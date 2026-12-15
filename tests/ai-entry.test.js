import test from "node:test";
import assert from "node:assert/strict";

const persons = [
	{ id: 7, name: "小杰", identity_tag: "老公", personValue: "老公", color: "#111" },
	{ id: 9, name: "小美", identity_tag: "老婆", personValue: "老婆", color: "#222" },
	{ id: "both", name: "共同", identity_tag: "共同", personValue: "both", color: "#333" },
];

const log = [];
let requestHandler = null;
globalThis.uni = {
	showLoading: (opts) => log.push(["loading", opts.title]),
	hideLoading: () => log.push(["hide"]),
	showToast: (opts) => log.push(["toast", opts.title]),
	showModal: (opts) => log.push(["modal", opts.title, opts.content]),
	request: (opts) => requestHandler(opts),
	showActionSheet() {},
	authorize: () => Promise.reject(new Error("deny")),
};

test("ai-entry: prepare / submit / process", async () => {
	const { resolveAiPerson, prepareAiDiary, submitAiDiary, processAiDiaryText } =
		await import("@/services/ai-entry.js");

	assert.equal(resolveAiPerson("", "7", persons), "both");
	assert.equal(resolveAiPerson("我", 7, persons), 7);
	assert.equal(resolveAiPerson("自己", 7, persons), 7);
	assert.equal(resolveAiPerson("ME", 7, persons), 7);
	assert.equal(resolveAiPerson("老婆", 7, persons), 9);
	assert.equal(resolveAiPerson("未知", 7, persons), "both");

	let r = prepareAiDiary(null, "text", persons, 7);
	assert.equal(r.title, "AI 解析不完整");
	r = prepareAiDiary({ date: "2026-12-15", event: "不存在" }, "text", persons, 7);
	assert.equal(r.title, "事件类型不支持");
	r = prepareAiDiary({ date: "2026-12-15", event: "喝水", person: "我", event_remark: "" }, "喝水500ml", persons, 7);
	assert.deepEqual(r.payload, {
		date: "2026-12-15", person: "老公", event: "喝水", eventRemark: "喝水500ml", attachments: [],
	});
	r = prepareAiDiary({
		date: "2026-12-15", event: "运动", person: "老婆",
		event_remark: "卧推 4组×10次 60kg 状态不错", attachments: [{ url: "a" }],
	}, "orig", persons, 7);
	assert.equal(r.payload.eventRemark, "卧推 · 4组×10次 · 60kg · 状态不错");
	assert.deepEqual(r.payload.attachments, [{ url: "a" }]);

	// 解析 → 创建 → 提示 → onAdded
	log.length = 0;
	const requests = [];
	requestHandler = (opts) => {
		requests.push({ method: opts.method, url: opts.url, data: opts.data });
		if (opts.url.endsWith("/ai/diary/parse")) {
			opts.success({
				statusCode: 200,
				data: { code: 0, message: "ok", data: { date: "2026-12-15", event: "喝水", person: "我", event_remark: "" } },
			});
		} else {
			opts.success({ statusCode: 200, data: { code: 0, message: "ok", data: { ID: 100 } } });
		}
	};
	let added = false;
	let res = await processAiDiaryText("明天老公喝水 500ml", {
		myTag: "老婆",
		persons,
		myPersonId: 7,
		onAdded: async () => {
			added = true;
		},
	});
	assert.equal(res.ok, true);
	assert.equal(requests.length, 2);
	assert.ok(requests[0].url.endsWith("/ai/diary/parse"));
	assert.equal(requests[0].data.my_identity, "老婆");
	assert.deepEqual(requests[0].data.persons, ["小杰", "小美", "共同"]);
	const createReq = requests[1];
	assert.ok(createReq.url.endsWith("/diary"));
	assert.equal(createReq.method, "POST");
	assert.deepEqual(createReq.data, {
		date: "2026-12-15", person: "老公", event: "喝水",
		event_remark: "明天老公喝水 500ml", attachments: [],
	});
	assert.equal(added, true);
	assert.deepEqual(log, [
		["loading", "AI 解析中..."],
		["hide"],
		["loading", "添加中..."],
		["hide"],
		["toast", "添加成功"],
	]);

	// 解析结果不完整：弹窗提示，不发起创建
	log.length = 0;
	requests.length = 0;
	requestHandler = (opts) => {
		requests.push({ method: opts.method, url: opts.url });
		opts.success({ statusCode: 200, data: { code: 0, message: "ok", data: { event: "喝水" } } });
	};
	res = await processAiDiaryText("t", { persons, myPersonId: 7 });
	assert.equal(res.ok, false);
	assert.equal(res.reason, "invalid");
	assert.equal(requests.length, 1);
	assert.deepEqual(log.at(-1), ["modal", "AI 解析不完整", "未返回日期或事件，请换个说法试试"]);

	// 解析失败
	log.length = 0;
	requestHandler = (opts) => opts.success({ statusCode: 200, data: { code: 500, message: "AI 异常" } });
	res = await processAiDiaryText("t", { persons, myPersonId: 7 });
	assert.equal(res.ok, false);
	assert.equal(res.reason, "parse_failed");

	// 创建失败：hideLoading，不提示成功
	log.length = 0;
	requestHandler = (opts) => {
		opts.success({ statusCode: 200, data: { code: 500, message: "写入失败" } });
	};
	res = await submitAiDiary({ date: "2026-12-15", event: "喝水", person: "我" }, "t", { persons, myPersonId: 7 });
	assert.equal(res.ok, false);
	assert.equal(res.reason, "create_failed");
	assert.deepEqual(log, [["loading", "添加中..."], ["toast", "写入失败"], ["hide"]]);
});
