/**
 * 图标字体加载（CDN）
 *
 * 全站图标统一用 Remix Icon，字形走 CDN，不打进包里：
 *   - H5 / App：注入 `@font-face`，字体文件由浏览器按需下载（只在用到时才请求）
 *   - 微信小程序：WXSS 不支持网络字体，改用 `uni.loadFontFace` 运行时注册，
 *     且必须 `global: true` 才对所有页面生效
 *
 * 类名与码点在 `styles/icons.css`，映射表在 `utils/icons.js`。
 *
 * 【小程序注意】网络字体要求字体域名在小程序后台的「downloadFile 合法域名」里，
 * 否则 loadFontFace 会失败、图标全部空白。不想动这个配置就只能把字体打进包里。
 */
export const ICON_FONT_FAMILY = "remixicon";

/**
 * 固定版本，不要用 latest：
 * 码点跟着版本走，版本漂移会让 styles/icons.css 里的码点对不上字形。
 * 换版本时同步改 scripts/gen-icon-css.py 里的版本号并重新生成样式。
 */
export const ICON_FONT_VERSION = "4.6.0";
export const ICON_FONT_URL = `https://cdn.bootcdn.net/ajax/libs/remixicon/${ICON_FONT_VERSION}/remixicon.woff2`;

const STYLE_ID = "icon-font-face";
let installed = false;

/** 注册图标字体。App.vue onLaunch 调用一次，重复调用无副作用。 */
export function installIconFont() {
	if (installed) return;
	installed = true;

	// #ifdef MP-WEIXIN
	uni.loadFontFace({
		family: ICON_FONT_FAMILY,
		source: `url("${ICON_FONT_URL}")`,
		global: true,
		fail: (err) => {
			// 静默失败会让所有图标空白，留个日志方便排查（多半是域名没配白名单）
			console.warn("[icon-font] 图标字体加载失败：", err);
		},
	});
	// #endif

	// #ifdef H5 || APP-PLUS
	if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
	const style = document.createElement("style");
	style.id = STYLE_ID;
	// font-display: block —— 字体就绪前保持不可见，避免先闪一堆豆腐块
	style.textContent =
		`@font-face{font-family:"${ICON_FONT_FAMILY}";` +
		`src:url("${ICON_FONT_URL}") format("woff2");` +
		"font-display:block;font-weight:normal;font-style:normal;}";
	document.head.appendChild(style);
	// #endif
}
