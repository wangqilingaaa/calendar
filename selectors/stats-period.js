/**
 * 统计周期取数辅助（纯函数）。
 *
 * 页面一次拉取覆盖所有周期的并集区间，再在这里按周期切分，
 * 避免 week / month / lastMonth 各自请求造成同一月份重复拉取与非同一快照。
 */

/** 多个周期区间的并集（最小起点 ~ 最大终点） */
export function unionRange(ranges = {}, ids = []) {
	const starts = ids
		.map((id) => ranges[id] && ranges[id][0])
		.filter(Boolean)
		.sort();
	const ends = ids
		.map((id) => ranges[id] && ranges[id][1])
		.filter(Boolean)
		.sort();
	if (!starts.length || !ends.length) return ["", ""];
	return [starts[0], ends[ends.length - 1]];
}

/**
 * 把并集区间拉到的事件 / 身体测量记录按周期切分。
 * 口径：旧「体重」日记事件不进入统计，体重趋势由身体测量记录承载。
 */
export function sliceStatsByPeriods(
	allEvents = [],
	allBodyRecords = [],
	ranges = {},
	ids = [],
) {
	const events = {};
	const bodyRecords = {};
	const activeDays = {};

	ids.forEach((id) => {
		const [start, end] = ranges[id] || ["", ""];
		const list = (allEvents || []).filter(
			(event) =>
				event.date >= start && event.date <= end && event.type !== "weight",
		);
		events[id] = list;
		activeDays[id] = new Set(list.map((event) => event.date || "")).size;
		bodyRecords[id] = (allBodyRecords || []).filter(
			(record) => record.date >= start && record.date <= end,
		);
	});

	return { events, bodyRecords, activeDays };
}
