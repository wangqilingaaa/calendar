/**
 * 图标映射：业务语义名 → Remix Icon 图标名
 *
 * 唯一的图标来源。页面/组件只用语义名（`<app-icon name="eat" />`），
 * 不直接写 `ri-*` 类名，换图标库时只改这一个文件。
 *
 * 字形与样式在 `styles/icons.css`（由 `scripts/gen-icon-css.py` 生成，不要手改）：
 * 脚本会从 CDN 下载官方字体，只裁出这里用到的字形再 Base64 内联。
 * 为什么不用运行时 CDN 加载，见那个脚本的头部注释（App 逻辑层没有 document、小程序 WXSS 不支持网络字体）。
 *
 * 新增图标：
 *   1. 在这里加一条映射（图标名去 remixicon.com 查，注意要 `-line` 线形版本）
 *   2. 跑 `python3 scripts/gen-icon-css.py` 重新生成 styles/icons.css
 * 少跑第 2 步的话图标会是空白（类名没有码点、字体里也没有字形），这是唯一的坑。
 */

/** 图标字体版本。码点跟版本绑定，改版本要重新生成样式，别单独动这一行 */
export const ICON_FONT_VERSION = "4.6.0";

/** 图标字体 CDN 地址（仅供脚本下载，客户端不请求它） */
export const ICON_FONT_CDN =
	`https://cdn.bootcdn.net/ajax/libs/remixicon/${ICON_FONT_VERSION}/remixicon.woff2`;

/** 图标类名前缀，Remix Icon 的约定 */
export const ICON_PREFIX = "ri-";

/** 语义名 → 图标名（不含前缀，含 -line 后缀） */
export const ICON_MAP = {
	// 事件类型（store/calendar.js 的 EVENT_TYPES）
	water: "drop-line",
	eat: "restaurant-line",
	exercise: "run-line",
	medicine: "capsule-line",
	study: "book-open-line",
	weight: "weight-line",
	anniversary: "heart-line",
	task: "checkbox-circle-line",
	custom: "pencil-line",

	// 通用动作
	edit: "edit-line",
	close: "close-line",
	send: "send-plane-line",
	check: "check-line",
	back: "arrow-left-s-line",

	// 导航与「我的」页设置项
	both: "group-line",
	statistics: "bar-chart-2-line",
	profile: "user-line",
	binding: "links-line",
	color: "palette-line",
	theme: "moon-line",
	meal: "calendar-line",

	// 周餐计划：餐次
	breakfast: "sun-line",
	lunch: "restaurant-line",
	dinner: "moon-line",
	snack: "cake-3-line",

	// 其它
	sun: "sun-line",
	moon: "moon-line",
	mic: "mic-line",
	ai: "sparkling-line",

	// 密码显隐
	eye: "eye-line",
	"eye-off": "eye-off-line",
};

/** 未知语义名的兜底图标，保证永远有东西可渲染 */
export const ICON_FALLBACK = "pencil-line";

/**
 * 语义名 → 可直接挂在元素上的类名。
 * @param {string} name 语义名，如 "eat"
 * @returns {string} 类名，如 "ri-restaurant-line"
 */
export function resolveIconClass(name) {
	return ICON_PREFIX + (ICON_MAP[name] || ICON_FALLBACK);
}
