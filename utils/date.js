/**
 * 日期工具唯一来源。
 *
 * 约定：
 * - dateKey(year, month, day) 与历史接口保持一致，month 为 0 起始（同 Date#getMonth）。
 * - formatDateKey(date) 用于把 Date 转成 yyyy-mm-dd；
 * - 自然周统一按「周一为一周第一天」计算（todayIndex 周一 = 0）。
 */

const WEEKDAY_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/** 两位数字补零 */
export function pad2(value) {
	return String(value).padStart(2, "0");
}

/** year + 0 起始 month + day → "yyyy-mm-dd" */
export function dateKey(year, month, day) {
	return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

/** Date → "yyyy-mm-dd" */
export function formatDateKey(date) {
	return dateKey(date.getFullYear(), date.getMonth(), date.getDate());
}

/** 当前日期 → "yyyy-mm-dd" */
export function todayKey(now = new Date()) {
	return formatDateKey(now);
}

/** 当前月份 → "yyyy-mm" */
export function monthKey(now = new Date()) {
	return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

/**
 * 相对当前周偏移 offset 周的周一（0 = 本周，1 = 下周，-1 = 上周）
 * @returns {Date}
 */
export function mondayOf(offset = 0, now = new Date()) {
	const dow = now.getDay() === 0 ? 7 : now.getDay();
	const monday = new Date(now);
	monday.setDate(now.getDate() - dow + 1 + offset * 7);
	return monday;
}

/** 今天是本周第几天（周一 = 0，周日 = 6） */
export function todayIndex(now = new Date()) {
	const dow = now.getDay();
	return dow === 0 ? 6 : dow - 1;
}

/** yyyy-mm-dd → "周日"…"周六"；无法解析时返回空串 */
export function weekdayOf(dateText) {
	const [year, month, day] = String(dateText).split("-").map(Number);
	const date = new Date(year, month - 1, day);
	return Number.isNaN(date.getTime()) ? "" : WEEKDAY_NAMES[date.getDay()];
}

/** Date → "M月D日" */
export function formatMonthDay(date) {
	return `${date.getMonth() + 1}月${date.getDate()}日`;
}

/** "yyyy-mm-dd" → "M月D日" */
export function formatKeyMonthDay(key) {
	const [, month, day] = String(key).split("-").map(Number);
	return `${month}月${day}日`;
}

/** 起止日期键 → "12月7日 – 12月13日" */
export function formatRangeText(startKey, endKey) {
	return `${formatKeyMonthDay(startKey)} – ${formatKeyMonthDay(endKey)}`;
}

/**
 * 统计周期 → 起止日期键（闭区间）
 * @param {"week"|"month"|"lastMonth"} periodId
 */
export function getPeriodRange(periodId, now = new Date()) {
	if (periodId === "week") {
		const monday = mondayOf(0, now);
		const sunday = new Date(monday);
		sunday.setDate(monday.getDate() + 6);
		return [formatDateKey(monday), formatDateKey(sunday)];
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

/** 日期时间串 → 仅保留 yyyy-mm-dd 部分（展示用） */
export function isoDateOf(value) {
	return value ? String(value).substring(0, 10) : "";
}

/** 展示用 HH:mm；无法解析时退回截取原串的时间或日期部分 */
export function formatTime(time) {
	if (!time) return "";
	const date = new Date(time);
	if (isNaN(date.getTime())) {
		return time.substring(11, 16) || time.substring(0, 10);
	}
	return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}
