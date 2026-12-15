/**
 * 月历网格选择器（纯函数）。
 *
 * 把某月的 monthData（按日期键分组的事件与状态）展开成月历网格单元：
 * - 按当月实际需要渲染 5 或 6 行（不固定 42 格）；
 * - 每格带日期、是否本月、是否今天、状态浅色底、人物色点；
 * - 可传入 now 便于单测。
 */
import { DATE_STATUSES } from "@/constants/event-types.js";
import { dateKey, formatDateKey } from "@/utils/date.js";
import { findPersonById, normalizePersonId } from "@/utils/person-id.js";
import { withAlpha } from "@/utils/color.js";

export function buildCalendarCells({
	year,
	month,
	monthData = {},
	persons = [],
	now = new Date(),
} = {}) {
	const todayKeyStr = formatDateKey(now);

	const firstDay = new Date(year, month, 1).getDay();
	const startOffset = firstDay === 0 ? 6 : firstDay - 1;
	const daysInMonth = new Date(year, month + 1, 0).getDate();
	const daysInPrevMonth = new Date(year, month, 0).getDate();
	const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

	const cells = [];
	for (let i = 0; i < totalCells; i++) {
		let day;
		let isCurrentMonthCell;
		let dateYear;
		let dateMonth;

		if (i < startOffset) {
			day = daysInPrevMonth - startOffset + i + 1;
			isCurrentMonthCell = false;
			dateYear = month === 0 ? year - 1 : year;
			dateMonth = month === 0 ? 11 : month - 1;
		} else if (i - startOffset >= daysInMonth) {
			day = i - startOffset - daysInMonth + 1;
			isCurrentMonthCell = false;
			dateYear = month === 11 ? year + 1 : year;
			dateMonth = month === 11 ? 0 : month + 1;
		} else {
			day = i - startOffset + 1;
			isCurrentMonthCell = true;
			dateYear = year;
			dateMonth = month;
		}

		const key = dateKey(dateYear, dateMonth, day);
		const data = monthData[key];
		const status = data?.status?.status;

		const statusDef = status
			? DATE_STATUSES.find((item) => item.id === status) || DATE_STATUSES[0]
			: DATE_STATUSES[0];

		const personSet = new Set();
		if (data && Array.isArray(data.events)) {
			data.events.forEach((event) => {
				personSet.add(normalizePersonId(event.person || "both", persons));
			});
		}

		const personDots = [...personSet].map((personId) => {
			const person = findPersonById(personId, persons);
			return person ? { color: person.color } : { color: "#9B59B6" };
		});

		cells.push({
			year: dateYear,
			month: dateMonth,
			day,
			isCurrentMonth: isCurrentMonthCell,
			isToday: key === todayKeyStr,
			key,
			status: status || "normal",
			// 状态只用整格浅色底表示，不再叠加角标 / 底部横条
			statusSoft:
				statusDef.color !== "transparent"
					? withAlpha(statusDef.color, 0.12)
					: "",
			personDots,
		});
	}
	return cells;
}
