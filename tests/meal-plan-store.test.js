import test from "node:test";
import assert from "node:assert/strict";

const pending = [];
globalThis.uni = {
	request(opts) {
		pending.push(opts);
	},
	showToast(opts) {},
	reLaunch() {},
	getStorageSync() {
		return "";
	},
	setStorageSync() {},
	removeStorageSync() {},
};

const OK = (data) => ({ statusCode: 200, data: { code: 0, message: "ok", data } });
const ERR = () => ({ statusCode: 200, data: { code: 500, message: "失败" } });
const flush = () => new Promise((r) => setTimeout(r, 0));

function respond(res, idx = 0) {
	const opts = pending.splice(idx, 1)[0];
	assert.ok(opts, "有未响应的请求");
	opts.success(res);
	return opts;
}
function lastRequest() {
	return pending[pending.length - 1];
}
function makeDetail({ id = 3, exists = true, breakfast = [], materials = [] } = {}) {
	const plan = Array.from({ length: 7 }, () => ({}));
	plan[0].breakfast = breakfast;
	return { exists, id, plan, materials };
}

test("meal-plan store: load / race / optimistic / rollback / ensurePlan", async () => {
	const { createMealPlanStore, weekKeyOf } = await import("@/store/meal-plan.js");
	assert.equal(weekKeyOf(0, new Date(2026, 11, 15)), "2026-12-14");
	assert.equal(weekKeyOf(1, new Date(2026, 11, 15)), "2026-12-21");

	// 1. 加载当前周
	const store = createMealPlanStore();
	let p = store.loadWeek(0);
	assert.equal(store.loading.value, true);
	let req = lastRequest();
	assert.equal(req.method, "GET");
	assert.ok(req.url.endsWith("/meal-plan"));
	assert.equal(req.data.week_start_date, "2026-12-14");
	respond(OK(makeDetail({
		id: 3,
		breakfast: [{ ID: 11, dish_name: "小米粥", done: 0 }],
		materials: [{ ID: 21, name: "鸡蛋", purchased: false }],
	})));
	assert.equal(await p, true);
	assert.equal(store.loading.value, false);
	assert.equal(store.planId.value, 3);
	assert.deepEqual(store.plan[0].breakfast, [{ id: 11, name: "小米粥", done: false }]);
	assert.deepEqual(store.materials, [{ id: 21, name: "鸡蛋", purchased: false }]);

	// 2. 切周竞态：旧请求晚返回不覆盖新周，且不提前清 loading
	store.weekOffset.value = 1;
	const pOld = store.loadWeek(1);
	store.weekOffset.value = 2;
	const pNew = store.loadWeek(2);
	assert.equal(pending.length, 2);
	respond(OK(makeDetail({ id: 7, breakfast: [{ id: 71, name: "旧周粥", done: false }] })), 0);
	assert.equal(await pOld, false);
	assert.equal(store.loading.value, true);
	respond(OK(makeDetail({ id: 8, breakfast: [{ id: 81, name: "新周粥", done: true }] })));
	assert.equal(await pNew, true);
	assert.equal(store.loading.value, false);
	assert.equal(store.planId.value, 8);
	assert.equal(store.plan[0].breakfast[0].name, "新周粥");

	// 3. 打卡乐观更新、并发互斥与失败回滚
	const s2 = createMealPlanStore();
	p = s2.loadWeek(0);
	respond(OK(makeDetail({
		id: 3,
		breakfast: [{ id: 11, dish_name: "小米粥", done: false }],
		materials: [{ ID: 21, name: "鸡蛋", purchased: false }],
	})));
	await p;
	let togglePromise = s2.toggleDish(0, "breakfast", 0);
	assert.equal(s2.plan[0].breakfast[0].done, true);
	req = lastRequest();
	assert.ok(req.url.endsWith("/meal-plan/items/11"));
	assert.deepEqual(req.data, { done: true });
	const before = pending.length;
	assert.equal(s2.toggleDish(0, "breakfast", 0), undefined);
	assert.equal(pending.length, before);
	respond(OK({}));
	await togglePromise;
	togglePromise = s2.toggleDish(0, "breakfast", 0);
	assert.equal(s2.plan[0].breakfast[0].done, false);
	respond(ERR());
	await togglePromise;
	assert.equal(s2.plan[0].breakfast[0].done, true);

	// 4. 添加 / 删除 / 部分失败清空
	p = s2.addDish(0, "lunch", "面条");
	await flush();
	req = lastRequest();
	assert.ok(req.url.endsWith("/meal-plan/3/items"));
	assert.deepEqual(req.data, { day_index: 0, meal_id: "lunch", name: "面条", done: false });
	respond(OK({ id: 31, name: "面条", done: false }));
	await p;
	assert.equal(s2.plan[0].lunch.length, 1);

	p = s2.removeDish(0, "lunch", 0);
	req = lastRequest();
	assert.ok(req.url.endsWith("/meal-plan/items/31"));
	respond(OK({}));
	await p;
	assert.equal(s2.plan[0].lunch.length, 0);

	s2.plan[0].dinner = [{ id: 51, name: "A", done: false }, { id: 52, name: "B", done: false }];
	p = s2.clearDishes(0, "dinner");
	assert.equal(pending.length, 2);
	respond(OK({}), 0);
	respond(ERR(), 0);
	await p;
	assert.deepEqual(s2.plan[0].dinner.map((d) => d.id), [52]);

	// 5. 没有 planId 时先创建周计划，再插入菜品
	const s3 = createMealPlanStore();
	p = s3.loadWeek(0);
	respond(OK({ exists: false, plan: Array.from({ length: 7 }, () => ({})) }));
	await p;
	assert.equal(s3.planId.value, 0);
	p = s3.addDish(0, "breakfast", "煎蛋");
	await flush();
	req = lastRequest();
	assert.ok(req.url.endsWith("/meal-plan"));
	assert.deepEqual(req.data, { week_start_date: "2026-12-14" });
	respond(OK({ id: 44 }));
	await flush();
	req = lastRequest();
	assert.ok(req.url.endsWith("/meal-plan/44/items"));
	respond(OK({ id: 45, name: "煎蛋", done: false }));
	await p;
	assert.equal(s3.planId.value, 44);
	assert.equal(s3.plan[0].breakfast[0].name, "煎蛋");

	// 6. 加载中拒绝添加
	s3.loading.value = true;
	const beforeCount = pending.length;
	assert.equal(await s3.addDish(0, "lunch", "x"), undefined);
	assert.equal(pending.length, beforeCount);
	s3.loading.value = false;

	// 7. 原材料：切换回滚、添加、删除、清空已购部分失败
	togglePromise = s2.toggleMaterial(0);
	assert.equal(s2.materials[0].purchased, true);
	req = lastRequest();
	assert.ok(req.url.endsWith("/meal-plan/materials/21"));
	assert.deepEqual(req.data, { purchased: true });
	respond(ERR());
	await togglePromise;
	assert.equal(s2.materials[0].purchased, false);

	p = s2.addMaterial(" 豆腐 ");
	await flush();
	req = lastRequest();
	assert.ok(req.url.endsWith("/meal-plan/3/materials"));
	assert.deepEqual(req.data, { name: "豆腐", purchased: false });
	respond(OK({ ID: 61, name: "豆腐", purchased: false }));
	await p;
	assert.equal(s2.materials.at(-1).name, "豆腐");

	p = s2.removeMaterial(s2.materials.length - 1);
	req = lastRequest();
	assert.ok(req.url.endsWith("/meal-plan/materials/61"));
	respond(OK({}));
	await p;
	assert.equal(s2.materials.some((m) => m.id === 61), false);

	s2.materials.splice(0, s2.materials.length,
		{ id: 71, name: "A", purchased: true },
		{ id: 72, name: "B", purchased: true },
		{ id: 73, name: "C", purchased: false },
	);
	p = s2.clearPurchasedMaterials();
	assert.equal(pending.length, 2);
	respond(OK({}), 0);
	respond(ERR(), 0);
	await p;
	assert.deepEqual(s2.materials.map((m) => m.id), [72, 73]);

	// 8. 复制上周
	p = s2.copyLastWeek();
	await flush();
	req = lastRequest();
	assert.ok(req.url.endsWith("/meal-plan/copy-last-week"));
	assert.deepEqual(req.data, { week_start_date: "2026-12-14" });
	respond(OK(makeDetail({ id: 99, breakfast: [{ id: 91, name: "复制来的", done: false }] })));
	assert.deepEqual(await p, { ok: true });
	assert.equal(s2.planId.value, 99);
	assert.equal(s2.plan[0].breakfast[0].name, "复制来的");
});
