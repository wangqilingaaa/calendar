/**
 * 认证状态 — Token 持久化 + 登录状态管理
 */
import { isLoggedIn, saveToken, clearToken } from "@/api/request.js";
import {
	sessionGet,
	sessionSet,
	sessionRemove,
	SESSION_USER_KEY,
} from "@/utils/session.js";

const STORAGE_USER_KEY = "auth_user";

function readPersistedUser() {
	try {
		return uni.getStorageSync(STORAGE_USER_KEY) || "";
	} catch (_) {
		return "";
	}
}

/**
 * 获取当前用户信息。
 * 会话级（未勾选「记住我」）优先，与 api/request.js 的 token 取值口径保持一致。
 */
export function getUser() {
	const raw = sessionGet(SESSION_USER_KEY) || readPersistedUser();
	try {
		return raw ? JSON.parse(raw) : null;
	} catch (_) {
		return null;
	}
}

/**
 * 保存用户信息。
 * @param {object} user
 * @param {boolean} [remember=true] false 时只写 sessionStorage
 */
function saveUser(user, remember = true) {
	const raw = JSON.stringify(user);
	if (remember) {
		sessionRemove(SESSION_USER_KEY);
		uni.setStorageSync(STORAGE_USER_KEY, raw);
		return;
	}
	if (sessionSet(SESSION_USER_KEY, raw)) {
		try {
			uni.removeStorageSync(STORAGE_USER_KEY);
		} catch (_) {
			/* ignore */
		}
		return;
	}
	// sessionStorage 不可用时退回持久化，避免登录后立刻丢用户信息
	uni.setStorageSync(STORAGE_USER_KEY, raw);
}

/** 清除登录态 */
export function logout() {
	clearToken();
	sessionRemove(SESSION_USER_KEY);
	try {
		uni.removeStorageSync(STORAGE_USER_KEY);
	} catch (_) {
		/* ignore */
	}
}

/**
 * 登录成功后保存
 * @param {string} token
 * @param {object} user
 * @param {boolean} [remember=true] 是否记住登录态（关闭应用后仍保持）
 */
export function setAuth(token, user, remember = true) {
	saveToken(token, remember);
	saveUser(
		{
			id: user.id,
			username: user.username,
			identity_tag: user.identity_tag || "",
			gender: user.gender || "",
		},
		remember,
	);
}

/**
 * 局部更新用户信息（如修改 identity_tag / gender 后同步本地）。
 * 写回原存储位置：会话登录写会话，持久登录写持久化。
 */
export function updateUserFields(fields = {}) {
	const current = getUser() || {};
	const merged = { ...current, ...fields };
	const raw = JSON.stringify(merged);
	if (sessionGet(SESSION_USER_KEY)) {
		sessionSet(SESSION_USER_KEY, raw);
	} else {
		uni.setStorageSync(STORAGE_USER_KEY, raw);
	}
	return merged;
}

/** 检查登录状态 */
export function checkAuth() {
	return isLoggedIn();
}
