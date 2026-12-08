/**
 * 统计页数据聚合
 *
 * 页面（pages/statistics）只负责顶部导航、视图切换、周期选择与取数；
 * 所有口径计算集中在这里，四个视图组件（stats-overview / stats-gym /
 * stats-body / stats-records）只做呈现，不再各自实现一套聚合规则。
 *
 * 口径约定（与重构前保持一致）：
 * - 旧「体重」日记事件不进入统计，改由身体测量记录（/body-metrics）承载；
 * - 健身记录（source === 'gym'）按组明细累加，容量 = 次数 × 负重；
 * - 月维度趋势按自然周（周一）聚合，避免日容量在整月视图里呈锯齿噪声；
 * - 动作强度进度用估算 1RM（Epley），避免「加重降次」被误判为退步。
 */
import {
	getDateRangeEvents,
	aggregateByPersonThenType,
	EVENT_TYPES,
	PERSONS,
	dateKey,
} from "@/store/calendar.js";
import { normalizePersonId } from "@/store/persons.js";
import { queryBodyMetricsByRange } from "@/api/body-metrics.js";
import { formatGymDuration, formatGymDistance } from "@/utils/exercise.js";

/* ============ 周期 ============ */

export const PERIODS = Object.freeze([
	{ id: "week", label: "本周" },
	{ id: "month", label: "本月" },
	{ id: "lastMonth", label: "上个月" },
]);

/** 统计周期 → 起止日期键（闭区间） */
export function getPeriodRange(periodId, now = new Date()) {
	if (periodId === "week") {
		const dow = now.getDay() === 0 ? 7 : now.getDay();
		const monday = new Date(now);
		monday.setDate(now.getDate() - dow + 1);
		const sunday = new Date(monday);
		sunday.setDate(monday.getDate() + 6);
		return [
			dateKey(monday.getFullYear(), monday.getMonth(), monday.getDate()),
			dateKey(sunday.getFullYear(), sunday.getMonth(), sunday.getDate()),
		];
	}

	if (periodId === "lastMonth") {
		// 先定位到上个月 1 号再取该月最后一天，跨年（1 月看上一年 12 月）也能自然兼容
		const last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
		return [
			dateKey(last.getFullYear(), last.getMonth(), 1),
			dateKey(
				last.getFullYear(),
				last.getMonth(),
				new Date(last.getFullYear(), last.getMonth() + 1, 0).getDate(),
			),
		];
	}

	return [
		dateKey(now.getFullYear(), now.getMonth(), 1),
		dateKey(
			now.getFullYear(),
			now.getMonth(),
			new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
		),
	];
}

/** 起止日期键 → 「12月7日 – 12月13日」 */
export function formatRangeText(startKey, endKey) {
	const format = (key) => {
		const [, month, day] = String(key).split("-").map(Number);
		return `${month}月${day}日`;
	};
	return `${format(startKey)} – ${format(endKey)}`;
}

/* ============ 取数 ============ */

/**
 * 一次性拉取三个周期的事件与身体测量记录。
 * 身体测量只跟当前账号走，且失败时降级为空数组，不阻塞事件统计。
 */
export async function loadStatsData() {
	const ids = PERIODS.map((p) => p.id);
	const ranges = {};
	ids.forEach((id) => {
		ranges[id] = getPeriodRange(id);
	});

	const [eventLists, bodyLists] = await Promise.all([
		Promise.all(ids.map((id) => getDateRangeEvents(...ranges[id]))),
		Promise.all(
			ids.map((id) =>
				queryBodyMetricsByRange(...ranges[id]).catch(() => null),
			),
		),
	]);

	const events = {};
	const bodyRecords = {};
	const activeDays = {};

	ids.forEach((id, index) => {
		// 体重趋势已由身体测量记录承载，旧「体重」日记事件不再进入统计口径
		const list = (eventLists[index] || []).filter(
			(event) => event.type !== "weight",
		);
		events[id] = list;
		activeDays[id] = new Set(list.map((event) => event.date || "")).size;
		const body = bodyLists[index];
		bodyRecords[id] = Array.isArray(body?.records) ? body.records : [];
	});

	return { events, bodyRecords, activeDays, ranges };
}

/* ============ 概览 ============ */

/**
 * 概览：活跃天 + 记录总数 + 各人物记录数对比。
 * 人物对比按记录数降序，条形长度按最大值归一化。
 */
export function buildOverview(events, persons, activeDays) {
	const aggregated = aggregateByPersonThenType(events, persons);
	const total = aggregated.reduce((sum, person) => sum + person.total, 0);
	const max = Math.max(1, ...aggregated.map((person) => person.total));

	const personBars = aggregated
		.map((person) => ({
			id: person.id,
			name: person.name,
			color: person.color,
			total: person.total,
			percent: Math.round((person.total / max) * 100),
		}))
		.sort((a, b) => b.total - a.total);

	return { activeDays, total, personBars };
}

/* ============ 记录（类别 × 人物矩阵） ============ */

/**
 * 记录矩阵：行 = 事件类别，列 = 人物。
 * 只保留至少有一格非零的类别；列固定为动态人物列表 + 本期有数据的人物，
 * 值为 0 的格子由组件弱化展示，方便横向对比两人差异。
 */
export function buildRecordsMatrix(events, persons = []) {
	const aggregated = aggregateByPersonThenType(events, persons);
	const byId = {};
	aggregated.forEach((person) => {
		byId[String(person.id)] = person;
	});

	const columns = [];
	const pushColumn = (person) => {
		if (!person || person.id === undefined) return;
		if (columns.some((col) => String(col.id) === String(person.id))) return;
		columns.push({ id: person.id, name: person.name, color: person.color });
	};
	persons.forEach(pushColumn);
	aggregated.forEach(pushColumn);

	const rows = EVENT_TYPES.map((type) => {
		const cells = columns.map((col) => {
			const person = byId[String(col.id)];
			const hit = person?.types?.find((item) => item.id === type.id);
			return hit ? hit.total : 0;
		});
		return { id: type.id, name: type.name, color: type.color, cells };
	}).filter((row) => row.cells.some((value) => value > 0));

	const totals = columns.map((_, index) =>
		rows.reduce((sum, row) => sum + row.cells[index], 0),
	);

	return {
		columns,
		rows,
		totals,
		grandTotal: totals.reduce((sum, value) => sum + value, 0),
	};
}

/* ============ 力量训练 ============ */

export const GYM_COLOR = "#4CAF50";
export const GYM_GRID_COLOR = "rgba(76, 175, 80, 0.25)";
export const GYM_FADE_COLOR = "rgba(76, 175, 80, 0.5)";
export const GYM_TOP_N = 5;
// Epley 公式在 12 次以内较可靠，超过后估算偏差明显，需要提示
const HIGH_REP_THRESHOLD = 12;

function toNumber(value) {
	const num = Number(value);
	return Number.isFinite(num) ? num : 0;
}

export function formatVolume(value) {
	if (!Number.isFinite(value) || value <= 0) return "0";
	return value >= 1000
		? `${(value / 1000).toFixed(1)}t`
		: `${Math.round(value)}kg`;
}

function formatWeightNumber(value) {
	return String(Number(Number(value).toFixed(2)));
}

/** 动态人物列表补齐 legacy 兜底项，保证历史人物值归一化后仍能取到名称与配色 */
function getSeedPersons(list = []) {
	const seed = list.slice();
	PERSONS.forEach((person) => {
		if (!seed.find((item) => item.id === person.id)) seed.push(person);
	});
	return seed;
}

/**
 * 动作副文案：负重的按次数组展示最大重量，
 * 有氧 / 计时动作展示累计时长与距离。
 */
function buildGymActionMeta(item) {
	const weightText =
		item.maxWeight > 0 ? `最重 ${formatWeightNumber(item.maxWeight)}kg` : "";
	if (item.hasRepsSets) {
		return `${item.sets}组 · ${weightText || "自重"}`;
	}
	const durationText = formatGymDuration(item.duration);
	const distanceText = item.distance > 0 ? formatGymDistance(item.distance) : "";
	const loadText =
		item.maxWeight > 0 ? `负重 ${formatWeightNumber(item.maxWeight)}kg` : "";
	if (item.hasCardio) {
		return [durationText, distanceText, loadText].filter(Boolean).join(" · ");
	}
	return [`${item.sets}组`, durationText, distanceText, weightText]
		.filter(Boolean)
		.join(" · ");
}

/** 将某天归到所在自然周（周一）的日期键 */
function mondayKeyOf(dateText) {
	const [year, month, day] = dateText.split("-").map(Number);
	const date = new Date(year, month - 1, day);
	date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
	return dateKey(date.getFullYear(), date.getMonth(), date.getDate());
}

/** 月维度趋势按自然周聚合，避免日容量在整月视图里呈锯齿噪声 */
function buildWeeklyTrendPoints(byDate, useVolume) {
	const buckets = {};
	Object.keys(byDate).forEach((date) => {
		const key = mondayKeyOf(date);
		if (!buckets[key]) buckets[key] = 0;
		buckets[key] += useVolume ? byDate[date].volume : byDate[date].sets;
	});
	return Object.keys(buckets)
		.sort()
		.map((key) => {
			const [, month, day] = key.split("-").map(Number);
			return {
				id: key,
				date: key,
				label: `${month}/${day}`,
				value: useVolume ? Math.round(buckets[key]) : buckets[key],
			};
		});
}

/**
 * 力量训练聚合。
 *
 * @param {Array} events 已筛选的健身事件（可再按人物过滤）
 * @param {Array} personList 动态人物列表
 * @param {string} periodId 周期 id，决定趋势按天还是按周
 */
export function buildGymStats(events, personList, periodId = "week") {
	const gymEvents = events.filter((event) => event.source === "gym");
	const result = {
		hasData: gymEvents.length > 0,
		recordCount: gymEvents.length,
		trainingDays: 0,
		totalSets: 0,
		totalVolume: 0,
		hasVolume: false,
		actionCount: 0,
		rankedActions: [],
		trend: { label: "", unit: "", points: [] },
		personSummaries: [],
	};
	if (!gymEvents.length) return result;

	const personMap = {};
	getSeedPersons(personList).forEach((person) => {
		personMap[person.id] = person;
	});

	const daySet = new Set();
	const byDate = {};
	const byAction = {};
	const byPerson = {};

	gymEvents.forEach((event) => {
		const date = event.date || "";
		const sets = Array.isArray(event.sets) ? event.sets : [];
		const action = event.action || event.title || "未命名动作";

		if (!byAction[action]) {
			byAction[action] = {
				name: action,
				sets: 0,
				volume: 0,
				maxWeight: 0,
				duration: 0,
				distance: 0,
				hasRepsSets: false,
				hasCardio: false,
				e1rmByDate: {},
				hasHighReps: false,
			};
		}
		const actionStat = byAction[action];

		// 组明细逐组累加：次数×负重算容量，时长/距离单独累计供计时与有氧动作展示
		let setCount = 0;
		let volume = 0;
		let duration = 0;
		let distance = 0;
		sets.forEach((set) => {
			const reps = toNumber(set.reps);
			const weight = toNumber(set.weight_kg);
			const setDuration = toNumber(set.duration_sec);
			const setDistance = toNumber(set.distance_m);
			if (reps > 0 || setDuration > 0) setCount += 1;
			volume += reps * weight;
			duration += setDuration;
			distance += setDistance;
			if (reps > 0) actionStat.hasRepsSets = true;
			if (weight > actionStat.maxWeight) actionStat.maxWeight = weight;
			// 强度进度用估算 1RM（Epley）衡量；自重记录没有外部负荷，不进入折线
			if (weight > 0 && reps > 0 && date) {
				const e1rm = weight * (1 + reps / 30);
				if (
					!actionStat.e1rmByDate[date] ||
					e1rm > actionStat.e1rmByDate[date]
				) {
					actionStat.e1rmByDate[date] = e1rm;
				}
				if (reps > HIGH_REP_THRESHOLD) actionStat.hasHighReps = true;
			}
		});

		if (date) daySet.add(date);
		result.totalSets += setCount;
		result.totalVolume += volume;

		if (date) {
			if (!byDate[date]) byDate[date] = { sets: 0, volume: 0 };
			byDate[date].sets += setCount;
			byDate[date].volume += volume;
		}

		actionStat.sets += setCount;
		actionStat.volume += volume;
		actionStat.duration += duration;
		actionStat.distance += distance;

		const personId = normalizePersonId(event.person || "both", personList);
		if (!byPerson[personId]) byPerson[personId] = { days: new Set(), sets: 0 };
		if (date) byPerson[personId].days.add(date);
		byPerson[personId].sets += setCount;
	});

	result.trainingDays = daySet.size;
	result.actionCount = Object.keys(byAction).length;

	// 有重量记录时容量更贴近训练强度；纯自重组用组数兜底
	const useVolume = result.totalVolume > 0;
	result.hasVolume = useVolume;
	const actionList = Object.values(byAction)
		.map((item) => ({
			...item,
			sortValue: useVolume ? item.volume : item.sets,
			e1rmPoints: Object.keys(item.e1rmByDate)
				.sort()
				.map((date) => ({
					id: date,
					date,
					value: Number(item.e1rmByDate[date].toFixed(1)),
				})),
		}))
		.sort((a, b) => b.sortValue - a.sortValue || b.sets - a.sets);
	const maxSortValue = actionList.length
		? Math.max(...actionList.map((item) => item.sortValue))
		: 0;

	result.rankedActions = actionList.map((item) => ({
		name: item.name,
		e1rmPoints: item.e1rmPoints,
		hasHighReps: item.hasHighReps,
		metaText: buildGymActionMeta(item),
		valueText:
			useVolume && item.volume > 0
				? formatVolume(item.volume)
				: item.hasRepsSets || item.duration <= 0
					? `${item.sets}组`
					: formatGymDuration(item.duration),
		barPercent:
			maxSortValue > 0
				? Math.max(Math.round((item.sortValue / maxSortValue) * 100), 4)
				: 0,
	}));

	// 周视图按天看节奏；月维度聚合到自然周，日和周的噪声尺度差别很大
	const bucketWeekly = periodId !== "week";
	const trendPoints = bucketWeekly
		? buildWeeklyTrendPoints(byDate, useVolume)
		: Object.keys(byDate)
			.sort()
			.map((date) => ({
				id: date,
				date,
				value: useVolume ? Math.round(byDate[date].volume) : byDate[date].sets,
			}));
	result.trend = {
		label: `${useVolume ? "容量趋势" : "组数趋势"}${bucketWeekly ? " · 按周" : ""}`,
		unit: useVolume ? "kg" : "组",
		points: trendPoints,
	};

	result.personSummaries = Object.keys(byPerson)
		.map((personId) => {
			const info = personMap[personId] || { name: personId, color: "#9B59B6" };
			return {
				// byPerson 的键会被对象隐式转成字符串，这里统一按字符串输出，
				// 保证 chip 选中值与 normalizePersonId 的筛选比较口径一致
				id: String(personId),
				name: info.name,
				color: info.color,
				days: byPerson[personId].days.size,
				sets: byPerson[personId].sets,
			};
		})
		.sort((a, b) => b.sets - a.sets);

	return result;
}

/* ============ 身体数据 ============ */

export const BODY_TREND_METRICS = Object.freeze([
	{ key: "weight_kg", label: "体重", unit: "kg", color: "#FF6B6B" },
	{ key: "body_fat_pct", label: "体脂率", unit: "%", color: "#FF9800" },
	{ key: "bmi", label: "BMI", unit: "", color: "#4A90D9" },
	{ key: "chest_cm", label: "胸围", unit: "cm", color: "#E85D75" },
	{ key: "waist_cm", label: "腰围", unit: "cm", color: "#4CAF50" },
	{ key: "hip_cm", label: "臀围", unit: "cm", color: "#9C27B0" },
	{ key: "arm_cm", label: "臂围", unit: "cm", color: "#00ACC1" },
	{ key: "thigh_cm", label: "大腿围", unit: "cm", color: "#8D6E63" },
	{ key: "calf_cm", label: "小腿围", unit: "cm", color: "#607D8B" },
]);

function formatBodyNumber(value) {
	if (typeof value !== "number" || Number.isNaN(value)) return "--";
	return String(Number(value.toFixed(1)));
}

function buildBodyPoints(records, metricKey) {
	return records
		.filter((record) => typeof record[metricKey] === "number")
		.map((record) => ({
			id: record.id,
			date: record.date,
			value: record[metricKey],
		}));
}

/**
 * 身体数据面板（仅当前账号）。
 * 指标 chips 只列出本期有数据的指标；选中项失效时回落到第一个可用指标。
 */
export function buildBodyStats(records = [], metricKey = "weight_kg") {
	const latest = records.length ? records[records.length - 1] : null;
	const trendOptions = BODY_TREND_METRICS.filter(
		(metric) => buildBodyPoints(records, metric.key).length > 0,
	);
	const activeMetric =
		trendOptions.find((metric) => metric.key === metricKey) ||
		trendOptions[0] ||
		BODY_TREND_METRICS[0];

	return {
		hasData: records.length > 0,
		count: records.length,
		latest: {
			date: latest ? latest.date : "",
			weightText:
				latest && latest.weight_kg != null
					? `${formatBodyNumber(latest.weight_kg)}kg`
					: "--",
			fatText:
				latest && latest.body_fat_pct != null
					? `${formatBodyNumber(latest.body_fat_pct)}%`
					: "--",
			bmiText:
				latest && latest.bmi != null ? formatBodyNumber(latest.bmi) : "--",
		},
		trendOptions,
		activeMetric,
		trendPoints: buildBodyPoints(records, activeMetric.key).slice(-30),
	};
}
