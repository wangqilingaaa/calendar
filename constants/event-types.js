/**
 * 日历事件类型与日期状态常量（唯一来源）。
 */

/** 预定义事件类型；countable 表示是否按次聚合计数 */
export const EVENT_TYPES = Object.freeze([
	{ id: "water", name: "喝水", countable: true, color: "#2196F3" },
	{ id: "eat", name: "吃饭", countable: true, color: "#5856D6" },
	{ id: "exercise", name: "运动", countable: true, color: "#4CAF50" },
	{ id: "medicine", name: "吃药", countable: true, color: "#FF9800" },
	{ id: "weight", name: "体重", countable: true, color: "#FF6B6B" },
	{ id: "study", name: "学习", countable: true, color: "#9C27B0" },
	{ id: "anniversary", name: "纪念日", countable: false, color: "#FF2D55" },
	{ id: "task", name: "待办", countable: false, color: "#FF5722" },
	{ id: "custom", name: "自定义", countable: false, color: "#8E8E93" },
]);

/** 预定义日期状态 */
export const DATE_STATUSES = Object.freeze([
	{ id: "normal", name: "普通", color: "transparent" },
	{ id: "holiday", name: "假期", color: "#4CAF50" },
	{ id: "busy", name: "忙碌", color: "#FF9800" },
	{ id: "important", name: "重要", color: "#FF2D55" },
]);
