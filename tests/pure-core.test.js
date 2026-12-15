import test from "node:test";
import assert from "node:assert/strict";

import {
	pad2,
	dateKey,
	formatDateKey,
	todayKey,
	monthKey,
	mondayOf,
	todayIndex,
	weekdayOf,
	formatMonthDay,
	formatKeyMonthDay,
	formatRangeText,
	formatTime,
	isoDateOf,
	getPeriodRange,
} from "@/utils/date.js";
import { withAlpha } from "@/utils/color.js";
import {
	findPersonById,
	normalizePersonId,
	toPersonPayload,
} from "@/utils/person-id.js";
import {
	mergeEventsForDisplay,
	buildEventViewRows,
	findEventGroupRecords,
	eventTime,
} from "@/selectors/event-view.js";
import {
	isBodyNumber,
	formatBodyNumber,
	buildBodyMetricChips,
	buildBodyTrend,
	buildBodyStats,
	buildWeightTrendBars,
	buildWeightDeltaText,
	buildBodyHistoryGroups,
} from "@/selectors/body-stats.js";
import {
	createEmptyBodyMetricForm,
	buildBodyMetricFormValues,
	buildBodyMetricPayload,
	buildBmiPreview,
} from "@/selectors/body-form.js";
import { BODY_FORM_FIELDS, BODY_TREND_METRICS } from "@/constants/body-metrics.js";
import { unionRange, sliceStatsByPeriods } from "@/selectors/stats-period.js";
import {
	diaryToEvent,
	gymRecordToEvent,
	typeIdByName,
	typeNameById,
	aggregateByPersonThenType,
} from "@/selectors/calendar.js";
import {
	buildOverview,
	buildRecordsMatrix,
	buildGymStats,
} from "@/selectors/stats.js";
import { formatVolume } from "@/utils/exercise.js";
import {
	emptyPlan,
	toDish,
	toMaterial,
	normalizeMealDetail,
	buildWeekRangeText,
	countPlanProgress,
	countMaterials,
	buildWeekDays,
} from "@/selectors/meal-plan.js";
import { buildCalendarCells } from "@/selectors/calendar-grid.js";
import {
	buildUserHeroStats,
	partnerDisplayName,
	buildBindingSummary,
} from "@/selectors/user-dashboard.js";

const PERSONS = [
	{ id: 7, name: "小杰", identity_tag: "老公", personValue: "老公", color: "#111" },
	{ id: 9, name: "小美", identity_tag: "老婆", personValue: "老婆", color: "#222" },
	{ id: "both", name: "共同", identity_tag: "共同", personValue: "both", color: "#333" },
];

test("date / color utils", () => {
	assert.equal(pad2(3), "03");
	assert.equal(dateKey(2026, 11, 15), "2026-12-15");
	assert.equal(formatDateKey(new Date(2026, 11, 15)), "2026-12-15");
	assert.equal(todayKey(new Date(2026, 11, 15)), "2026-12-15");
	assert.equal(monthKey(new Date(2026, 11, 15)), "2026-12");
	assert.equal(formatDateKey(mondayOf(0, new Date(2026, 11, 15))), "2026-12-14");
	assert.equal(formatDateKey(mondayOf(1, new Date(2026, 11, 15))), "2026-12-21");
	assert.equal(formatDateKey(mondayOf(0, new Date(2026, 11, 20))), "2026-12-14");
	assert.equal(todayIndex(new Date(2026, 11, 15)), 1);
	assert.equal(todayIndex(new Date(2026, 11, 20)), 6);
	assert.equal(weekdayOf("2026-12-15"), "周二");
	assert.equal(weekdayOf("bad"), "");
	assert.equal(formatMonthDay(new Date(2026, 11, 15)), "12月15日");
	assert.equal(formatKeyMonthDay("2026-12-07"), "12月7日");
	assert.equal(formatRangeText("2026-12-07", "2026-12-13"), "12月7日 – 12月13日");
	assert.equal(formatTime(""), "");
	assert.equal(formatTime("not-a-date"), "not-a-date");
	assert.equal(isoDateOf("2026-12-15T10:00:00+08:00"), "2026-12-15");
	assert.equal(isoDateOf(""), "");
	assert.deepEqual(getPeriodRange("week", new Date(2026, 11, 15)), ["2026-12-14", "2026-12-20"]);
	assert.deepEqual(getPeriodRange("month", new Date(2026, 11, 15)), ["2026-12-01", "2026-12-31"]);
	assert.deepEqual(getPeriodRange("lastMonth", new Date(2026, 0, 10)), ["2025-12-01", "2025-12-31"]);
	assert.equal(withAlpha("#FF9800", 0.12), "rgba(255, 152, 0, 0.12)");
	assert.equal(withAlpha("bad", 0.1), "");
});

test("person identity normalization", () => {
	assert.equal(normalizePersonId("", PERSONS), "both");
	assert.equal(normalizePersonId("7", PERSONS), 7);
	assert.equal(normalizePersonId("老公", PERSONS), 7);
	assert.equal(normalizePersonId("小美", PERSONS), 9);
	assert.equal(normalizePersonId("husband", PERSONS), "husband");
	assert.equal(normalizePersonId("unknown", PERSONS), "both");
	assert.equal(findPersonById("both", PERSONS).name, "共同");
	assert.equal(findPersonById("nope", PERSONS), null);
	assert.equal(toPersonPayload(7, PERSONS), "老公");
	assert.equal(toPersonPayload("both", PERSONS), "both");
	assert.equal(toPersonPayload("x", PERSONS), "x");
});

test("event-view merge / rows / group records", () => {
	const raw = [
		{ id: 1, source: "diary", type: "water", title: "喝水", person: "7", createdAt: "2026-12-15T10:00:00+08:00" },
		{ id: 2, source: "diary", type: "water", title: "喝水", person: "老公", createdAt: "2026-12-15T08:00:00+08:00" },
		{ id: 3, source: "diary", type: "task", title: "买菜", person: "both", createdAt: "2026-12-15T09:00:00+08:00" },
		{
			id: 4, source: "gym", type: "exercise", title: "卧推 · 4组×10次 · 60kg",
			action: "卧推", sets: [{ reps: 10, weight_kg: 60 }], trackingType: "reps",
			createdAt: "2026-12-15T11:00:00+08:00", person: "both",
		},
	];
	const merged = mergeEventsForDisplay(raw, PERSONS);
	assert.equal(merged.length, 3);
	assert.equal(merged[0].source, "gym");
	assert.equal(merged[1].id, 3);
	assert.equal(merged[2].id, 1);
	assert.equal(merged[2].count, 2);
	assert.equal(merged[2].person, 7);
	assert.equal(merged[2].createdAt, "2026-12-15T08:00:00+08:00");
	const rows = buildEventViewRows(merged);
	assert.equal(rows[0].title, "卧推");
	assert.equal(rows[0].metrics, "1组×10次 · 60kg");
	assert.equal(rows[0].kindLabel, "次数");
	assert.equal(eventTime({ createdAt: "bad" }), 0);
	assert.deepEqual(findEventGroupRecords(raw, merged[2], PERSONS).map((e) => e.id), [1, 2]);
	assert.deepEqual(findEventGroupRecords(raw, merged[0], PERSONS), []);
	assert.equal(findEventGroupRecords(raw, { ...merged[2], title: "喝水2" }, PERSONS).length, 0);
});

test("body stats selectors", () => {
	assert.deepEqual(BODY_TREND_METRICS.map((m) => m.key), [
		"weight_kg", "body_fat_pct", "bmi", "chest_cm", "waist_cm",
		"hip_cm", "arm_cm", "thigh_cm", "calf_cm",
	]);
	assert.equal(BODY_FORM_FIELDS.length, 13);
	assert.equal(BODY_FORM_FIELDS.some((f) => f.key === "bmi"), false);
	const rec = {
		id: 1, date: "2026-12-15", weight_kg: 70.5, body_fat_pct: 20, bmi: 22.1,
		muscle_mass_kg: 30.2, water_pct: 55, visceral_fat_level: 8, bmr_kcal: 1550,
		height_cm: 175, chest_cm: 95, waist_cm: 80, hip_cm: 92, arm_cm: 32,
		thigh_cm: 55, calf_cm: 36,
	};
	const chips = buildBodyMetricChips(rec);
	assert.equal(chips.length, 14);
	assert.deepEqual(chips[0], { key: "weight_kg", label: "体重", value: "70.5kg" });
	assert.deepEqual(chips[2], { key: "bmi", label: "BMI", value: "22.1" });
	assert.deepEqual(chips[5], { key: "visceral_fat_level", label: "内脏脂肪", value: "8" });
	assert.deepEqual(chips[6], { key: "bmr_kcal", label: "基础代谢", value: "1550kcal" });
	assert.equal(isBodyNumber(NaN), false);
	assert.equal(formatBodyNumber("x"), "--");
	assert.equal(formatBodyNumber(70.466), "70.5");
	assert.equal(formatBodyNumber(undefined, "—"), "—");

	const records = [
		{ id: 1, date: "2026-12-01", weight_kg: 72 },
		{ id: 2, date: "2026-12-08", weight_kg: 71 },
		{ id: 3, date: "2026-12-15", weight_kg: 71.5 },
	];
	const trend = buildBodyTrend(records, "bmi");
	assert.equal(trend.options.length, 1);
	assert.equal(trend.activeMetric.key, "weight_kg");
	assert.equal(trend.points.length, 3);
	const stats = buildBodyStats(records, "weight_kg");
	assert.equal(stats.latest.weightText, "71.5kg");
	assert.equal(stats.latest.fatText, "--");
	assert.equal(stats.latest.weightNum, "71.5");
	assert.equal(stats.latest.hasWeight, true);
	assert.equal(stats.latest.hasFat, false);
	assert.equal(stats.latest.hasBmi, false);
	assert.equal(stats.latest.dateLabel, "12月15日");

	// 超过 4 个指标（全部 9 个趋势指标都有数据）时仍应全部作为可选项返回
	const manyMetrics = [
		{
			id: 10,
			date: "2026-12-15",
			weight_kg: 70,
			body_fat_pct: 20,
			bmi: 22,
			chest_cm: 95,
			waist_cm: 80,
			hip_cm: 92,
			arm_cm: 32,
			thigh_cm: 55,
			calf_cm: 36,
		},
	];
	const manyStats = buildBodyStats(manyMetrics, "waist_cm");
	assert.equal(manyStats.trendOptions.length, 9);
	assert.equal(manyStats.activeMetric.key, "waist_cm");
	assert.equal(manyStats.trendPoints.length, 1);
	const missingLatest = buildBodyStats([{ id: 11, date: "" }], "weight_kg");
	assert.equal(missingLatest.latest.dateLabel, "");
	assert.equal(missingLatest.latest.weightNum, "--");
	assert.equal(missingLatest.latest.hasWeight, false);
	const bars = buildWeightTrendBars(records);
	assert.equal(bars[0].height, 100);
	assert.equal(bars[1].height, 32);
	assert.equal(bars[2].last, true);
	assert.equal(buildWeightDeltaText(records), "较上周 ↑0.5kg");
	assert.equal(buildWeightDeltaText([records[0]]), "");

	const groups = buildBodyHistoryGroups([
		{ id: 1, date: "2026-12-01", weight_kg: 71 },
		{ id: 2, date: "2026-12-15", weight_kg: 70.5 },
		{ id: 3, date: "2026-12-15", weight_kg: 70.2 },
		{ id: 4, date: "", weight_kg: 70 },
	]);
	assert.deepEqual(groups.map((g) => g.date), ["2026-12-15", "2026-12-01"]);
	assert.equal(groups[0].weekday, "周二");
	assert.deepEqual(groups[0].records.map((r) => r.id), [3, 2]);
});

test("body form selector", () => {
	const empty = createEmptyBodyMetricForm("2026-12-15");
	assert.equal(Object.keys(empty).length, 15);
	assert.equal(empty.weight_kg, "");
	assert.equal("bmi" in empty, false);
	const vals = buildBodyMetricFormValues(
		{ id: 5, date: "2026-12-10", note: "晨起", weight_kg: 70.5, height_cm: 175, bmi: 22.5 },
		"2026-12-15",
	);
	assert.equal(vals.date, "2026-12-10");
	assert.equal(vals.weight_kg, "70.5");
	assert.equal(vals.waist_cm, "");

	let res = buildBodyMetricPayload({ date: "2026-12-15", note: " 晨起 ", weight_kg: "70.5", height_cm: "175" });
	assert.equal(res.payload.note, "晨起");
	assert.equal(res.payload.weight_kg, 70.5);
	assert.equal(res.payload.body_fat_pct, null);
	assert.equal(res.payload.height_cm, 175);
	assert.equal(buildBmiPreview({ weight_kg: "70.5", height_cm: "175" }), "23.0");
	assert.equal(buildBmiPreview({ weight_kg: "", height_cm: "175" }), "");
	assert.equal(buildBodyMetricPayload({ date: "2026-12-15", weight_kg: "abc" }).error, "体重请输入数字");
	assert.equal(buildBodyMetricPayload({ date: "2026-12-15", bmr_kcal: "1550.5" }).error, "基础代谢请输入整数");
	assert.equal(buildBodyMetricPayload({ date: "2026-12-15", weight_kg: "10" }).error, "体重需在 20–300kg 之间");
	assert.equal(buildBodyMetricPayload({ date: "2026-12-15", visceral_fat_level: "70" }).error, "内脏脂肪需在 1–60 之间");
	assert.equal(buildBodyMetricPayload({ date: "2026-12-15", note: "x" }).error, "至少填写一项指标");
});

test("stats period + aggregate selectors", () => {
	const ranges = {
		week: ["2026-12-14", "2026-12-20"],
		month: ["2026-12-01", "2026-12-31"],
		lastMonth: ["2026-11-01", "2026-11-30"],
	};
	assert.deepEqual(unionRange(ranges, ["week", "month", "lastMonth"]), ["2026-11-01", "2026-12-31"]);
	const all = [
		{ id: 1, type: "water", date: "2026-11-05" },
		{ id: 2, type: "weight", date: "2026-12-15" },
		{ id: 3, type: "eat", date: "2026-12-15" },
		{ id: 4, type: "water", date: "2026-12-15" },
		{ id: 5, type: "task", date: "2026-12-20" },
		{ id: 6, type: "task", date: "2026-12-21" },
	];
	const body = [
		{ id: 10, date: "2026-11-10", weight_kg: 72 },
		{ id: 11, date: "2026-12-15", weight_kg: 71 },
	];
	const out = sliceStatsByPeriods(all, body, ranges, ["week", "month", "lastMonth"]);
	assert.deepEqual(out.events.week.map((e) => e.id), [3, 4, 5]);
	assert.deepEqual(out.events.month.map((e) => e.id), [3, 4, 5, 6]);
	assert.deepEqual(out.events.lastMonth.map((e) => e.id), [1]);
	assert.equal(out.activeDays.month, 3);
	assert.deepEqual(out.bodyRecords.week.map((r) => r.id), [11]);

	assert.equal(typeNameById("water"), "喝水");
	assert.equal(typeNameById("nope"), "自定义");
	assert.equal(typeIdByName("吃饭"), "eat");
	assert.deepEqual(diaryToEvent({ ID: 11, event: "喝水", event_remark: "", person: "husband" }), {
		id: 11, source: "diary", type: "water", title: "喝水", count: 1, person: "husband", createdAt: "",
	});
	const ge = gymRecordToEvent({
		id: 5, action_name: "卧推", sets: [{ reps: 10, weight_kg: 60 }],
		tracking_type: "reps", person: "both", date: "2026-12-15",
	});
	assert.equal(ge.title, "卧推 · 1组×10次 · 60kg");
	assert.equal(ge.count, 0);

	const plain = [
		{ id: 1, type: "water", person: "7", date: "2026-12-15" },
		{ id: 2, type: "water", person: "老公", date: "2026-12-15" },
		{ id: 3, type: "eat", person: "both", date: "2026-12-15" },
	];
	const agg = aggregateByPersonThenType(plain, PERSONS);
	assert.equal(agg.length, 2);
	assert.equal(agg.find((p) => String(p.id) === "7").total, 2);
	const overview = buildOverview(plain, PERSONS, 1);
	assert.equal(overview.total, 3);
	assert.equal(overview.personBars[0].percent, 100);
	assert.equal(overview.personBars[1].percent, 50);
	const matrix = buildRecordsMatrix(plain, PERSONS);
	assert.equal(matrix.columns.length, 3);
	assert.equal(matrix.grandTotal, 3);

	const gymEvents = [
		{ source: "gym", action: "卧推", date: "2026-12-14", person: "7", sets: [{ reps: 10, weight_kg: 60 }, { reps: 8, weight_kg: 60 }] },
		{ source: "gym", action: "平板支撑", date: "2026-12-15", person: "both", sets: [{ duration_sec: 60 }] },
	];
	const gs = buildGymStats(gymEvents, PERSONS, "week");
	assert.equal(gs.trainingDays, 2);
	assert.equal(gs.totalSets, 3);
	assert.equal(gs.totalVolume, 1080);
	assert.equal(gs.actionCount, 2);
	assert.equal(gs.trend.metric, "volume");
	assert.equal(gs.trend.bucket, "day");
	assert.equal(gs.rankedActions[0].name, "卧推");
	assert.equal(gs.rankedActions[0].e1rmPoints[0].value, 80);
	assert.equal("metaText" in gs.rankedActions[0], false);
	assert.equal("label" in gs.trend, false);
	const gm = buildGymStats(gymEvents, PERSONS, "month");
	assert.equal(gm.trend.bucket, "week");
	assert.equal(gm.trend.points.length, 1);
	assert.equal(formatVolume(1080), "1.1t");
	assert.equal(formatVolume(500), "500kg");
});

test("meal-plan selectors", () => {
	const empty = emptyPlan();
	assert.equal(empty.length, 7);
	assert.deepEqual(Object.keys(empty[0]), ["breakfast", "lunch", "dinner", "snack"]);
	assert.notEqual(empty[0].breakfast, empty[1].breakfast);
	assert.deepEqual(toDish({ ID: 5, dish_name: "番茄炒蛋", done: 1 }), { id: 5, name: "番茄炒蛋", done: true });
	assert.deepEqual(toMaterial({ id: 8, name: "鸡蛋", purchased: 1 }), { id: 8, name: "鸡蛋", purchased: true });

	let norm = normalizeMealDetail({ plan: [] }, [{ id: 9, name: "旧食材", purchased: false }]);
	assert.equal(norm.planId, 0);
	assert.equal(norm.replaceMaterials, true);
	assert.deepEqual(norm.materials, []);

	const detail = {
		exists: true, id: 3,
		plan: Array.from({ length: 7 }, () => ({})),
		materials: [{ ID: 21, name: "鸡蛋", purchased: false }],
	};
	detail.plan[0].breakfast = [{ ID: 11, dish_name: "小米粥", done: true }];
	detail.plan[6].lunch = [{ id: 12, name: "牛肉面", done: false }];
	const existing = [{ id: 9, name: "旧食材", purchased: true }];
	norm = normalizeMealDetail(detail, existing);
	assert.equal(norm.planId, 3);
	assert.equal(norm.replaceMaterials, true);
	assert.equal(norm.materials[0].name, "鸡蛋");
	assert.deepEqual(norm.plan[0].breakfast, [{ id: 11, name: "小米粥", done: true }]);
	assert.equal(norm.plan[1].dinner.length, 0);
	norm = normalizeMealDetail({ ...detail, materials: undefined }, existing);
	assert.equal(norm.replaceMaterials, false);
	assert.equal(norm.materials, existing);

	const plan = emptyPlan();
	plan[0].breakfast = [{ id: 1, name: "A", done: true }, { id: 2, name: "B", done: false }];
	plan[0].lunch = [{ id: 3, name: "C", done: true }];
	assert.deepEqual(countPlanProgress(plan), { done: 2, total: 3 });
	assert.deepEqual(countMaterials([{ purchased: true }, { purchased: false }, {}]), { purchased: 1, unpurchased: 2 });
	assert.equal(buildWeekRangeText(0, new Date(2026, 11, 15)), "12月14日 – 12月20日");
	assert.equal(buildWeekRangeText(-1, new Date(2026, 11, 15)), "12月7日 – 12月13日");
	const days = buildWeekDays(plan, 0, new Date(2026, 11, 15));
	assert.equal(days.length, 7);
	assert.equal(days[0].label, "周一");
	assert.equal(days[1].isToday, true);
	assert.equal(days[0].isToday, false);
	assert.equal(days[0].done, 2);
	assert.equal(days[0].total, 3);
	assert.deepEqual(days[0].dots, ["on", "done", "", ""]);
	assert.deepEqual(days[0].filledMeals.map((m) => m.id), ["breakfast", "lunch"]);
	assert.equal(days[1].total, 0);
});

test("calendar grid selector", () => {
	const monthData = {
		"2026-12-01": { status: { status: "busy" }, events: [{ person: "7" }, { person: "老公" }] },
		"2026-12-15": { status: { status: "holiday" }, events: [{ person: "both" }, { person: "9" }] },
	};
	const cells = buildCalendarCells({ year: 2026, month: 11, monthData, persons: PERSONS, now: new Date(2026, 11, 15) });
	assert.equal(cells.length, 35);
	assert.deepEqual({ ...cells[0] }, {
		year: 2026, month: 10, day: 30, isCurrentMonth: false, isToday: false,
		key: "2026-11-30", status: "normal", statusSoft: "", personDots: [],
	});
	assert.equal(cells[1].key, "2026-12-01");
	assert.equal(cells[1].statusSoft, "rgba(255, 152, 0, 0.12)");
	assert.deepEqual(cells[1].personDots, [{ color: "#111" }]);
	const dec15 = cells.find((c) => c.key === "2026-12-15");
	assert.equal(dec15.isToday, true);
	assert.equal(dec15.statusSoft, "rgba(76, 175, 80, 0.12)");
	assert.deepEqual(dec15.personDots.map((d) => d.color), ["#333", "#222"]);
	const feb = buildCalendarCells({ year: 2026, month: 0, monthData: {}, persons: PERSONS, now: new Date(2026, 2, 1) });
	assert.equal(feb[0].key, "2025-12-29");
	assert.equal(feb.length, 35);
});

test("user-dashboard selectors", () => {
	const now = new Date(2026, 11, 15);
	let stats = buildUserHeroStats({
		"2026-12-15": { events: [1, 2] },
		"2026-12-14": { events: [1] },
		"2026-12-13": { events: [1] },
		"2026-12-12": { events: [] },
		"2026-12-11": { events: [1] },
	}, now);
	assert.deepEqual(stats, { monthDays: 4, monthEvents: 5, streak: 3 });
	stats = buildUserHeroStats({ "2026-12-14": { events: [1] }, "2026-12-13": { events: [1] } }, now);
	assert.equal(stats.streak, 2);
	stats = buildUserHeroStats({ "2026-12-01": { events: [1] }, "2026-11-30": { events: [1] } }, new Date(2026, 11, 1));
	assert.equal(stats.streak, 1);
	assert.equal(stats.monthDays, 1);

	assert.equal(partnerDisplayName({ partner_user: { identity_tag: "老婆", username: "u" }, partner_user_id: 9 }), "老婆");
	assert.equal(partnerDisplayName({ partner_user_id: 9 }), "用户9");
	let sum = buildBindingSummary([]);
	assert.deepEqual(sum, { activeBindings: [], pendingIncomingCount: 0, partnerNames: [], bindingText: "未绑定伴侣", bindingRowText: "未绑定" });
	sum = buildBindingSummary([{ status: "pending", role: "receiver", partner_user_id: 9 }]);
	assert.equal(sum.bindingText, "1 条申请待处理");
	assert.equal(sum.bindingRowText, "1 条待处理");
	sum = buildBindingSummary([
		{ status: "active", partner_user: { identity_tag: "老婆" }, partner_user_id: 9 },
		{ status: "active", partner_user: { identity_tag: "小美" }, partner_user_id: 10 },
		{ status: "pending", role: "requester", partner_user_id: 11 },
	]);
	assert.equal(sum.bindingText, "已和 老婆、小美 绑定");
	assert.equal(sum.bindingRowText, "已绑定 老婆、小美");
	assert.equal(sum.pendingIncomingCount, 0);
});
