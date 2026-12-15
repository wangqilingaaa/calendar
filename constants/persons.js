/**
 * 人物基础常量（唯一来源）。
 *
 * LEGACY_PERSONS 仅用于兼容历史数据里的人物值（husband / wife / both）与兜底展示，
 * 新代码请优先使用 store/persons.js 的动态人物列表。
 */

/** 兜底人物列表（未登录或加载失败时） */
export const LEGACY_PERSONS = Object.freeze([
	{ id: "husband", name: "老公", color: "#4A90D9" },
	{ id: "wife", name: "老婆", color: "#E884A6" },
	{ id: "both", name: "共同", color: "#9B59B6" },
]);

/** 人物配色盘 — 按顺序循环分配 */
export const PERSON_COLORS = Object.freeze([
	"#4A90D9", // 蓝
	"#E884A6", // 粉
	"#9B59B6", // 紫
	"#FF6B6B", // 红
	"#4CAF50", // 绿
	"#FF9800", // 橙
]);
