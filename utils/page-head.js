/**
 * 自定义导航栏头部适配
 *
 * pages.json 中声明 navigationStyle: custom 的页面需要自己避开状态栏，
 * 微信端还要避让右上角胶囊按钮。所有页面统一通过 components/page-header 使用，
 * 页面本身不再直接调用本函数。
 */
import { computed } from "vue";

/** 回退样式：H5 / APK 等无法读取胶囊信息的场景 */
function fallbackStyle(statusBarHeight, sidePadding) {
	return {
		paddingTop: statusBarHeight + "px",
		height: "44px",
		lineHeight: "44px",
		paddingLeft: sidePadding,
		paddingRight: sidePadding,
	};
}

/**
 * @param {Object} [options]
 * @param {string} [options.sidePadding="20px"] 左右内边距；微信端右侧会被胶囊避让值覆盖
 */
export function usePageHeadStyle(options = {}) {
	const sidePadding = options.sidePadding || "20px";

	return computed(() => {
		const sys = uni.getSystemInfoSync();
		const statusBarHeight = sys.statusBarHeight || 0;
		try {
			// #ifdef MP-WEIXIN
			const menu = uni.getMenuButtonBoundingClientRect();
			if (menu && menu.bottom) {
				const navHeight = menu.bottom + 8;
				const padRight = sys.windowWidth - menu.left + 12;
				return {
					paddingTop: statusBarHeight + "px",
					height: navHeight - statusBarHeight + "px",
					lineHeight: menu.height + "px",
					paddingLeft: sidePadding,
					paddingRight: padRight + "px",
				};
			}
			// #endif
			return fallbackStyle(statusBarHeight, sidePadding);
		} catch (e) {
			return fallbackStyle(statusBarHeight, sidePadding);
		}
	});
}
