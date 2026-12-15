/**
 * 页面主题组合函数。
 *
 * 页面 setup 调用一次即可：
 * - 返回响应式的 isDark / pageThemeClass，替换各页面手写的 ref + onShow 重读；
 * - 自动在页面 onShow 时同步昼夜主题与资料主题（从「我的」页修改性别/主题后返回可即时生效）。
 */
import { onShow } from "@dcloudio/uni-app";
import { isDarkTheme, refreshTheme } from "@/store/theme.js";
import {
	profileThemeClass,
	refreshProfileTheme,
} from "@/store/profile-theme.js";

/** 立即同步一次主题状态（setup / 手动刷新时使用） */
export function syncPageTheme() {
	refreshTheme();
	refreshProfileTheme();
}

export function usePageTheme() {
	syncPageTheme();
	onShow(() => {
		syncPageTheme();
	});
	return {
		isDark: isDarkTheme,
		pageThemeClass: profileThemeClass,
	};
}
