/**
 * 主题管理 — 响应式昼夜模式状态 + 持久化（storage key: app_theme）。
 *
 * 约定：
 * - 默认可跟随系统；用户手动切换后以本地保存为准；
 * - setTheme 同时更新响应式状态与本地存储，页面/组件直接消费 isDarkTheme 即可，
 *   不需要各自在 onShow 里重新读取。
 */
import { ref, computed } from "vue";

const STORAGE_KEY = "app_theme";

function readTheme() {
	try {
		if (typeof uni === "undefined") return "light";
		const saved = uni.getStorageSync(STORAGE_KEY);
		if (saved === "dark" || saved === "light") return saved;
	} catch (_) {
		/* ignore */
	}
	try {
		const sys = uni.getSystemInfoSync();
		return sys.theme || "light";
	} catch (_) {
		return "light";
	}
}

/** 当前主题（"light" | "dark"） */
export const theme = ref(readTheme());

/** 是否深色模式（响应式） */
export const isDarkTheme = computed(() => theme.value === "dark");

/** 读取当前主题（兼容旧调用；新代码建议直接用 theme / isDarkTheme） */
export function getTheme() {
	return theme.value;
}

/** 切换并持久化主题 */
export function setTheme(mode) {
	theme.value = mode;
	try {
		uni.setStorageSync(STORAGE_KEY, mode);
	} catch (_) {
		/* ignore */
	}
}

/** 从本地存储重新同步（例如其他位置改写了存储） */
export function refreshTheme() {
	theme.value = readTheme();
}
