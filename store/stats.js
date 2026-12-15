/**
 * 统计取数（只负责网络请求与周期切分）。
 *
 * 聚合口径与展示常量已分别迁至：
 * - selectors/stats.js（概览/记录矩阵/力量训练纯聚合）
 * - selectors/body-stats.js（身体数据）
 * - constants/body-metrics.js（身体指标定义）
 */
import { getDateRangeEvents } from "@/store/calendar.js";
import { getPeriodRange } from "@/utils/date.js";
import { queryBodyMetricsByRange } from "@/api/body-metrics.js";
import {
	sliceStatsByPeriods,
	unionRange,
} from "@/selectors/stats-period.js";

/** 统计周期 id（展示文案由页面决定） */
export const PERIOD_IDS = Object.freeze(["week", "month", "lastMonth"]);

/** 一次拉取覆盖所有周期的并集区间，再按周期切分 */
export async function loadStatsData(now = new Date(), ids = PERIOD_IDS) {
	const ranges = {};
	ids.forEach((id) => {
		ranges[id] = getPeriodRange(id, now);
	});

	const [start, end] = unionRange(ranges, ids);
	const [allEvents, body] = await Promise.all([
		getDateRangeEvents(start, end),
		queryBodyMetricsByRange(start, end).catch(() => null),
	]);
	const allBodyRecords = Array.isArray(body?.records) ? body.records : [];

	return {
		...sliceStatsByPeriods(allEvents, allBodyRecords, ranges, ids),
		ranges,
	};
}
