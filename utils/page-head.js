/**
 * 自定义导航栏头部适配
 *
 * pages.json 中声明 navigationStyle: custom 的页面需要自己避开状态栏，
 * 微信端还要避让右上角胶囊按钮。各页面复用同一套计算，避免重复实现。
 */
import { computed } from "vue";

/** 回退样式：H5 / APK 等无法读取胶囊信息的场景 */
function fallbackStyle(statusBarHeight) {
	return {
		paddingTop: statusBarHeight + "px",
		height: "44px",
		lineHeight: "44px",
		paddingLeft: "20px",
		paddingRight: "20px",
	};
}

export function usePageHeadStyle() {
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
					paddingLeft: "20px",
					paddingRight: padRight + "px",
				};
			}
			// #endif
			return fallbackStyle(statusBarHeight);
		} catch (e) {
			return fallbackStyle(statusBarHeight);
		}
	});
}
