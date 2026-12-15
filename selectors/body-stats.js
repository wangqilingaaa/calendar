/**
 * 身体数据选择器（纯函数）。
 * 统一体重/体脂等指标的展示格式化、趋势点、趋势选项与体重变化文案，
 * 供身体数据页、统计页身体面板和「我的」页卡片复用。
 */
import {
	BODY_METRICS,
	BODY_TREND_METRICS,
} from "@/constants/body-metrics.js";
import { weekdayOf, formatKeyMonthDay } from "@/utils/date.js";

/** 是否为有效数字 */
export function isBodyNumber(value) {
	return typeof value === "number" && !Number.isNaN(value);
}

/** 数字展示：默认保留 1 位小数；非数字返回 fallback */
export function formatBodyNumber(value, fallback = "--") {
	if (!isBodyNumber(value)) return fallback;
	return String(Number(value.toFixed(1)));
}

/** 单条记录中所有有值指标的展示 chips */
export function buildBodyMetricChips(record, fallback = "--") {
	if (!record) return [];
	const chips = [];
	BODY_METRICS.forEach((field) => {
		if (record[field.key] == null) return;
		const unit = field.unit === "等级" ? "" : field.unit;
		chips.push({
			key: field.key,
			label: field.label,
			value: `${formatBodyNumber(record[field.key], fallback)}${unit}`,
		});
	});
	return chips;
}

/** 某指标的趋势点（过滤非数字值） */
export function buildBodyPoints(records = [], metricKey = "weight_kg") {
	return (records || [])
		.filter((record) => typeof record[metricKey] === "number")
		.map((record) => ({
			id: record.id,
			date: record.date,
			value: record[metricKey],
		}));
}

/**
 * 趋势面板数据：只列出有数据的指标；选中项失效时回落到第一个可用指标。
 * @param {Array} records 身体测量记录
 * @param {string} metricKey 当前选中指标
 * @param {number} limit 最多返回的点数（取最近 N 条）
 */
export function buildBodyTrend(records = [], metricKey = "weight_kg", limit = 30) {
	const options = BODY_TREND_METRICS.filter(
		(metric) => buildBodyPoints(records, metric.key).length > 0,
	);
	const activeMetric =
		options.find((metric) => metric.key === metricKey) ||
		options[0] ||
		BODY_TREND_METRICS[0];
	return {
		options,
		activeMetric,
		points: buildBodyPoints(records, activeMetric.key).slice(-limit),
	};
}

/**
 * 身体数据面板（仅当前账号）。
 * 指标 chips 只列出本期有数据的指标；选中项失效时回落到第一个可用指标。
 */
export function buildBodyStats(records = [], metricKey = "weight_kg") {
	const latest = records.length ? records[records.length - 1] : null;
	const trend = buildBodyTrend(records, metricKey);
	const hasWeight = !!(latest && latest.weight_kg != null);
	const hasFat = !!(latest && latest.body_fat_pct != null);
	const hasBmi = !!(latest && latest.bmi != null);
	const weightNum = hasWeight ? formatBodyNumber(latest.weight_kg) : "--";
	const fatNum = hasFat ? formatBodyNumber(latest.body_fat_pct) : "--";
	const bmiText = hasBmi ? formatBodyNumber(latest.bmi) : "--";

	const latestDate = latest && latest.date ? String(latest.date).slice(0, 10) : "";
	return {
		hasData: records.length > 0,
		count: records.length,
		latest: {
			date: latestDate,
			dateLabel: latestDate ? formatKeyMonthDay(latestDate) : "",
			hasWeight,
			hasFat,
			hasBmi,
			weightNum,
			fatNum,
			bmiText,
			weightText: hasWeight ? `${weightNum}kg` : "--",
			fatText: hasFat ? `${fatNum}%` : "--",
		},
		trendOptions: trend.options,
		activeMetric: trend.activeMetric,
		trendPoints: trend.points,
	};
}

/** 历史记录分组：日期倒序，同一天内新的在前；附带星期文案 */
export function buildBodyHistoryGroups(records = []) {
	const map = {};
	(records || []).forEach((record) => {
		const key = record.date || "";
		if (!key) return;
		if (!map[key]) map[key] = [];
		map[key].push(record);
	});
	return Object.keys(map)
		.sort((a, b) => b.localeCompare(a))
		.map((date) => ({
			date,
			weekday: weekdayOf(date),
			records: map[date].slice().reverse(),
		}));
}

/** 「我的」页体重柱状条：最近 N 条有体重的记录，按 min-max 归一化到 32%~100% */
export function buildWeightTrendBars(records = [], limit = 7) {
	const list = (records || [])
		.filter((item) => typeof item.weight_kg === "number")
		.slice(-limit);
	if (list.length < 2) return [];

	const values = list.map((item) => item.weight_kg);
	const min = Math.min.apply(null, values);
	const max = Math.max.apply(null, values);
	return list.map((item, index) => ({
		height:
			max === min
				? 55
				: Math.round(32 + ((item.weight_kg - min) / (max - min)) * 68),
		last: index === list.length - 1,
	}));
}

/** 「我的」页体重变化文案：与距今 6 天以上的最近一条体重比较 */
export function buildWeightDeltaText(records = []) {
	const list = (records || []).filter(
		(item) => typeof item.weight_kg === "number",
	);
	if (list.length < 2) return "";

	const latest = list[list.length - 1];
	const latestTime = new Date(latest.date).getTime();
	let base = null;
	for (let i = list.length - 2; i >= 0; i -= 1) {
		const gap =
			(latestTime - new Date(list[i].date).getTime()) / (24 * 60 * 60 * 1000);
		if (gap >= 6) {
			base = list[i];
			break;
		}
	}
	if (!base) return "";

	const diff = latest.weight_kg - base.weight_kg;
	if (Math.abs(diff) < 0.05) return "与上周持平";
	return `较上周 ${diff > 0 ? "↑" : "↓"}${Math.abs(diff).toFixed(1)}kg`;
}
