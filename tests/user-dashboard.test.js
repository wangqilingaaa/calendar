import test from "node:test";
import assert from "node:assert/strict";
import { formatDateKey } from "@/utils/date.js";

const todayKey = formatDateKey(new Date());
globalThis.uni = {
	getStorageSync(key) {
		if (key === "auth_user") {
			return JSON.stringify({ id: 7, username: "小杰", identity_tag: "老公", gender: "男" });
		}
		return "";
	},
	request(opts) {
		const path = opts.url.replace(/^https?:\/\/[^/]+/, "");
		let data = null;
		if (path.startsWith("/diary")) {
			data = {
				days: [{
					date: todayKey,
					diaries: [{ ID: 1, event: "喝水", event_remark: "", person: "7", CreatedAt: "2026-12-15T10:00:00+08:00" }],
					daily_status: { status: "normal" },
				}],
			};
		} else if (path.startsWith("/gym-records")) {
			data = { records: [] };
		} else if (path.startsWith("/body-metrics")) {
			data = { records: [{ id: 1, date: "2026-12-10", weight_kg: 70 }, { id: 2, date: "2026-12-01", weight_kg: 71.5 }] };
		} else if (path.startsWith("/binding")) {
			data = {
				list: [
					{ status: "active", role: "requester", partner_user_id: 9, partner_user: { id: 9, username: "u9", identity_tag: "老婆", gender: "女" } },
					{ status: "pending", role: "receiver", partner_user_id: 10, partner_user: { id: 10, username: "u10", identity_tag: "朋友", gender: "男" } },
				],
			};
		}
		opts.success({ statusCode: 200, data: { code: 0, message: "ok", data } });
	},
	showToast() {},
	showModal() {},
	reLaunch() {},
};

test("useUserDashboard loads stats / body / bindings", async () => {
	const { useUserDashboard } = await import("@/composables/use-user-dashboard.js");
	const d = useUserDashboard();
	await Promise.all([d.loadStats(), d.loadBody(), d.loadBindings()]);
	assert.deepEqual(d.stats.value, { monthDays: 1, monthEvents: 1, streak: 1 });
	assert.deepEqual(d.bodyRecords.value.map((r) => r.id), [2, 1]);
	assert.equal(d.bindingText.value, "已和 老婆 绑定");
	assert.equal(d.bindingRowText.value, "已绑定 老婆");
	assert.equal(d.pendingIncomingCount.value, 1);
	assert.equal(d.colorPersons.value.length, 3);
	assert.equal(d.colorPersons.value[0].identity_tag, "老公");
});
