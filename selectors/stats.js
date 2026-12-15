/**
 * 统计选择器（纯函数，无网络 / 无 UI 颜色与文案）。
 *
 * 口径约定：
 * - 旧「体重」日记事件不进入统计，改由身体测量记录（/body-metrics）承载；
 * - 健身记录（source === 'gym'）按组明细累加，容量 = 次数 × 负重；
 * - 月维度趋势按自然周（周一）聚合，避免日容量在整月视图里呈锯齿噪声；
 * - 动作强度进度用估算 1RM（Epley），避免「加重降次」被误判为退步。
 */
import { EVENT_TYPES } from "@/constants/event-types.js";
import { LEGACY_PERSONS } from "@/constants/persons.js";
import { normalizePersonId } from "@/utils/person-id.js";
import { formatDateKey, mondayOf } from "@/utils/date.js";
import { aggregateByPersonThenType } from "./calendar.js";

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

// Epley 公式在 12 次以内较可靠，超过后估算偏差明显，需要提示
const HIGH_REP_THRESHOLD = 12;

function toNumber(value) {
	const num = Number(value);
	return Number.isFinite(num) ? num : 0;
}

/** 动态人物列表补齐 legacy 兜底项，保证历史人物值归一化后仍能取到名称与配色 */
function getSeedPersons(list = []) {
	const seed = list.slice();
	LEGACY_PERSONS.forEach((person) => {
		if (!seed.find((item) => item.id === person.id)) seed.push(person);
	});
	return seed;
}

/** 将某天归到所在自然周（周一）的日期键 */
function mondayKeyOf(dateText) {
	const [year, month, day] = dateText.split("-").map(Number);
	return formatDateKey(mondayOf(0, new Date(year, month - 1, day)));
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
 * 力量训练聚合（只返回结构化数据，文案与配色由组件决定）。
 *
 * @param {Array} events 已筛选的健身事件（可再按人物过滤）
 * @param {Array} personList 动态人物列表
 * @param {string} periodId 周期 id，决定趋势按天还是按周
 * @returns {{
 *   hasData: boolean, recordCount: number, trainingDays: number,
 *   totalSets: number, totalVolume: number, hasVolume: boolean,
 *   actionCount: number,
 *   rankedActions: Array<{name, sets, volume, maxWeight, duration, distance,
 *     hasRepsSets, hasCardio, hasHighReps, sortValue, e1rmPoints}>,
 *   trend: { points: Array, metric: "volume"|"sets", bucket: "day"|"week" },
 *   personSummaries: Array
 * }}
 */
export function buildGymStats(events, personList, periodId = "week") {
	const gymEvents = (events || []).filter((event) => event.source === "gym");
	const result = {
		hasData: gymEvents.length > 0,
		recordCount: gymEvents.length,
		trainingDays: 0,
		totalSets: 0,
		totalVolume: 0,
		hasVolume: false,
		actionCount: 0,
		rankedActions: [],
		trend: { points: [], metric: "sets", bucket: "day" },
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

	result.rankedActions = actionList.map((item) => ({
		name: item.name,
		sets: item.sets,
		volume: item.volume,
		maxWeight: item.maxWeight,
		duration: item.duration,
		distance: item.distance,
		hasRepsSets: item.hasRepsSets,
		hasCardio: item.hasCardio,
		hasHighReps: item.hasHighReps,
		sortValue: item.sortValue,
		e1rmPoints: item.e1rmPoints,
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
		points: trendPoints,
		metric: useVolume ? "volume" : "sets",
		bucket: bucketWeekly ? "week" : "day",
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
