/**
 * 颜色工具（纯函数）。
 */

/** 把 #RRGGBB 转成带透明度的 rgba，用于状态底色、类型图标底色 */
export function withAlpha(hex, alpha) {
	if (!hex || hex[0] !== "#" || hex.length !== 7) return "";
	const r = parseInt(hex.slice(1, 3), 16);
	const g = parseInt(hex.slice(3, 5), 16);
	const b = parseInt(hex.slice(5, 7), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
