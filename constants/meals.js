/**
 * 周餐计划常量（唯一来源）。
 */

/** 餐次定义：id 与后端 meal_id 一致 */
export const MEALS = Object.freeze([
	{ id: "breakfast", name: "早餐", icon: "breakfast", color: "#f5a623" },
	{ id: "lunch", name: "午餐", icon: "lunch", color: "#ff7a45" },
	{ id: "dinner", name: "晚餐", icon: "dinner", color: "#7c6ce0" },
	{ id: "snack", name: "加餐", icon: "snack", color: "#34c38f" },
]);

/** 周一到周日完整标签 */
export const WEEKDAY_LABELS = Object.freeze([
	"周一",
	"周二",
	"周三",
	"周四",
	"周五",
	"周六",
	"周日",
]);

/** 周条短标签 */
export const WEEKDAY_SHORT = Object.freeze(["一", "二", "三", "四", "五", "六", "日"]);
