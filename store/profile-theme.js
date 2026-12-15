/**
 * 资料主题管理 — 根据当前登录用户的 gender 计算页面主题类（响应式）。
 *
 * 页面通过 composables/use-page-theme.js 的 usePageTheme() 自动在 onShow 同步，
 * 组件直接读取 profileThemeClass 即可。
 */
import { ref } from "vue";
import { getUser } from "@/store/auth.js";

/**
 * 根据性别值解析主题类。
 * 保持映射逻辑简单，方便后续继续扩展身份标签 / 会员等级等主题体系。
 */
export function resolveProfileThemeClass(gender = "") {
	if (gender === "男") {
		return "theme-male";
	}
	if (gender === "女") {
		return "theme-female";
	}
	return "theme-neutral";
}

/** 当前资料主题类（响应式） */
export const profileThemeClass = ref("theme-neutral");

/**
 * 重新同步资料主题类。
 * @param {string} [gender] 显式传入性别（用于刚保存资料时立即切换）；
 *                         不传则读取当前登录用户资料。
 */
export function refreshProfileTheme(gender) {
	let value = gender;
	if (value === undefined) {
		const user = getUser() || {};
		value = user.gender || "";
	}
	profileThemeClass.value = resolveProfileThemeClass(value || "");
	return profileThemeClass.value;
}

/** 读取当前资料主题类（兼容旧调用；新代码建议直接用 profileThemeClass） */
export function getCurrentProfileThemeClass() {
	return profileThemeClass.value;
}

// 模块加载时先按当前登录用户初始化一次
refreshProfileTheme();
