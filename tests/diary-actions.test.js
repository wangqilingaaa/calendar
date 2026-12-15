import test from "node:test";
import assert from "node:assert/strict";

const calls = [];
let queue = [];
globalThis.uni = {
	request(opts) {
		calls.push({ method: opts.method, url: opts.url, data: opts.data });
		const next = queue.shift() || { statusCode: 200, data: { code: 0, message: "ok", data: {} } };
		opts.success(next);
	},
	showToast() {},
	reLaunch() {},
	getStorageSync() {
		return "";
	},
	setStorageSync() {},
	removeStorageSync() {},
};

const persons = [
	{ id: 7, name: "小杰", identity_tag: "老公", personValue: "老公", color: "#111" },
	{ id: "both", name: "共同", identity_tag: "共同", personValue: "both", color: "#333" },
];

test("diary-actions orchestration", async () => {
	const actions = await import("@/store/diary-actions.js");
	const { mergeEventsForDisplay } = await import("@/selectors/event-view.js");
	const base = { year: 2026, month: 11, day: 15, persons };
	const last = () => calls[calls.length - 1];
	const rawEvents = [
		{ id: 11, source: "diary", type: "water", title: "喝水", person: "7", createdAt: "2026-12-15T10:00:00+08:00" },
		{ id: 12, source: "diary", type: "water", title: "喝水", person: "老公", createdAt: "2026-12-15T08:00:00+08:00" },
		{ id: 13, source: "diary", type: "water", title: "喝水", person: "both", createdAt: "2026-12-15T09:00:00+08:00" },
		{ id: 14, source: "gym", type: "exercise", title: "卧推", action: "卧推", sets: [], person: "both", createdAt: "2026-12-15T11:00:00+08:00" },
	];
	const merged = mergeEventsForDisplay(rawEvents, persons);
	const waterRow = merged.find((e) => e.type === "water" && String(e.person) === "7");

	// 新增日记
	calls.length = 0;
	let res = await actions.saveDiaryEventAction({ ...base, personId: "7", typeId: "water", title: "喝水500ml", date: "", original: null, rawEvents: [] });
	assert.deepEqual(res, { ok: true, unchanged: false, movedDate: false });
	assert.equal(last().method, "POST");
	assert.ok(last().url.endsWith("/diary"));
	assert.deepEqual(last().data, { date: "2026-12-15", person: "老公", event: "喝水", event_remark: "喝水500ml", attachments: [] });

	// 无修改编辑：不发请求
	let before = calls.length;
	res = await actions.saveDiaryEventAction({ ...base, personId: "7", typeId: "water", title: "喝水", date: "2026-12-15", original: waterRow, rawEvents });
	assert.deepEqual(res, { ok: true, unchanged: true, movedDate: false });
	assert.equal(calls.length, before);

	// 合并组编辑：组内全部记录一起改
	calls.length = 0;
	res = await actions.saveDiaryEventAction({ ...base, personId: "7", typeId: "water", title: "喝水500ml", date: "2026-12-16", original: waterRow, rawEvents });
	assert.deepEqual(res, { ok: true, unchanged: false, movedDate: true });
	assert.equal(calls.length, 2);
	assert.ok(calls[0].url.endsWith("/diary/11"));
	assert.ok(calls[1].url.endsWith("/diary/12"));
	assert.equal(calls[0].data.event_remark, "喝水500ml");

	// 新增健身记录
	calls.length = 0;
	res = await actions.saveGymRecordAction({ ...base, personId: "7", date: "", payload: { action: "卧推", trackingType: "reps", sets: [{ reps: 10, weight_kg: 60 }], note: "状态不错" }, original: null });
	assert.deepEqual(res, { ok: true, unchanged: false, movedDate: false });
	assert.ok(last().url.endsWith("/gym-records"));
	assert.equal(last().data.action_name, "卧推");
	assert.equal(last().data.person, "老公");

	// 健身记录编辑无修改
	before = calls.length;
	res = await actions.saveGymRecordAction({
		...base, personId: "7", date: "2026-12-15",
		payload: { action: "卧推", trackingType: "reps", sets: [{ reps: 10, weight_kg: 60 }], note: "状态不错" },
		original: { id: 3, action: "卧推", person: 7, sets: [{ reps: 10, weight_kg: 60 }], note: "状态不错" },
	});
	assert.deepEqual(res, { ok: true, unchanged: true, movedDate: false });
	assert.equal(calls.length, before);

	// 健身记录编辑保存
	res = await actions.saveGymRecordAction({
		...base, personId: "7", date: "2026-12-16",
		payload: { action: "卧推", trackingType: "reps", sets: [{ reps: 8, weight_kg: 65 }], note: "" },
		original: { id: 3, action: "卧推", person: 7, sets: [{ reps: 10, weight_kg: 60 }], note: "状态不错" },
	});
	assert.deepEqual(res, { ok: true, unchanged: false, movedDate: true });
	assert.ok(last().url.endsWith("/gym-records/3"));
	assert.equal(last().method, "PUT");

	// 减计数 / 删除
	calls.length = 0;
	await actions.decrementDateEvent({ ...base, event: { id: 3, source: "gym", type: "exercise", title: "卧推" } });
	assert.ok(last().url.endsWith("/gym-records/3"));
	assert.equal(last().method, "DELETE");
	await actions.deleteDateEvent({ ...base, event: waterRow, rawEvents });
	assert.deepEqual(calls.slice(-2).map((c) => `${c.method} ${c.url.split("/").pop()}`), ["DELETE 11", "DELETE 12"]);

	// 状态切换
	calls.length = 0;
	await actions.changeDiaryStatus(2026, 11, 15, "holiday");
	assert.ok(last().url.endsWith("/diary/status"));
	assert.deepEqual(last().data, { date: "2026-12-15", status: "holiday", status_remark: "" });

	// 失败返回 ok:false 不抛出
	queue = [{ statusCode: 200, data: { code: 500, message: "失败" } }];
	res = await actions.saveDiaryEventAction({ ...base, personId: "7", typeId: "water", title: "x", date: "", original: null, rawEvents: [] });
	assert.equal(res.ok, false);
});
