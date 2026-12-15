/**
 * 认证状态 — Token 与用户信息的持久化、会话兜底、登录态管理及 401 处理。
 *
 * 存储策略：
 * - 勾选「记住我」写持久化存储（localStorage / uni storage）；
 * - 未勾选只写会话级存储（sessionStorage），关闭标签页/应用即失效；
 * - 会话存储不可用时退回持久化，避免登录后立刻丢登录态。
 */
import { configureRequest } from "@/api/request.js";
import {
	sessionGet,
	sessionSet,
	sessionRemove,
	SESSION_TOKEN_KEY,
	SESSION_USER_KEY,
} from "@/utils/session.js";

const STORAGE_TOKEN_KEY = "auth_token";
const STORAGE_USER_KEY = "auth_user";

/** 防止并发 401 请求时重复提示和跳转 */
let isRedirectingToLogin = false;

function readPersisted(key) {
	try {
		return uni.getStorageSync(key) || "";
	} catch (_) {
		return "";
	}
}

function writePersisted(key, value) {
	try {
		uni.setStorageSync(key, value);
	} catch (_) {
		/* ignore */
	}
}

function removePersisted(key) {
	try {
		uni.removeStorageSync(key);
	} catch (_) {
		/* ignore */
	}
}

/** 读取：会话级优先，其次持久化（与旧 api/request.js 的取值口径保持一致） */
function readAuthValue(storageKey, sessionKey) {
	return sessionGet(sessionKey) || readPersisted(storageKey);
}

/** 保存：勾选记住写持久化并清会话；否则写会话并清持久化；会话不可用时退回持久化 */
function saveAuthValue(storageKey, sessionKey, value, remember = true) {
	if (remember) {
		sessionRemove(sessionKey);
		writePersisted(storageKey, value);
		return;
	}
	if (sessionSet(sessionKey, value)) {
		removePersisted(storageKey);
		return;
	}
	writePersisted(storageKey, value);
}

function clearAuthValue(storageKey, sessionKey) {
	sessionRemove(sessionKey);
	removePersisted(storageKey);
}

/* ============ Token ============ */

/** 获取当前 token（会话级优先） */
export function getToken() {
	return readAuthValue(STORAGE_TOKEN_KEY, SESSION_TOKEN_KEY);
}

/**
 * 保存 token。
 * @param {string} token
 * @param {boolean} [remember=true] false 时只写会话级存储
 */
export function saveToken(token, remember = true) {
	saveAuthValue(STORAGE_TOKEN_KEY, SESSION_TOKEN_KEY, token, remember);
}

/** 清除 token（会话与持久化都清） */
export function clearToken() {
	clearAuthValue(STORAGE_TOKEN_KEY, SESSION_TOKEN_KEY);
}

/** 是否已登录 */
export function isLoggedIn() {
	return !!getToken();
}

/* ============ 用户信息 ============ */

/** 获取当前用户信息（会话级优先） */
export function getUser() {
	const raw = readAuthValue(STORAGE_USER_KEY, SESSION_USER_KEY);
	try {
		return raw ? JSON.parse(raw) : null;
	} catch (_) {
		return null;
	}
}

function saveUser(user, remember = true) {
	saveAuthValue(
		STORAGE_USER_KEY,
		SESSION_USER_KEY,
		JSON.stringify(user),
		remember,
	);
}

/** 清除登录态（token + 用户信息） */
export function logout() {
	clearToken();
	clearAuthValue(STORAGE_USER_KEY, SESSION_USER_KEY);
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
		writePersisted(STORAGE_USER_KEY, raw);
	}
	return merged;
}

/** 检查登录状态 */
export function checkAuth() {
	return isLoggedIn();
}

/* ============ 401 处理 ============ */

/**
 * HTTP/业务码 401 的统一处理：清登录态、提示并跳转登录页。
 * 由 api/request.js 在收到 401 时通过注入的回调触发。
 */
export function handleUnauthorized() {
	if (isRedirectingToLogin) return;
	isRedirectingToLogin = true;

	clearToken();
	clearAuthValue(STORAGE_USER_KEY, SESSION_USER_KEY);

	uni.showToast({
		title: "登录已过期，请重新登录",
		icon: "none",
		duration: 2000,
	});

	let currentRoute = "";
	try {
		const pages = getCurrentPages();
		currentRoute = pages.length ? pages[pages.length - 1].route : "";
	} catch (_) {
		currentRoute = "";
	}
	if (currentRoute !== "pages/login/index") {
		setTimeout(() => {
			uni.reLaunch({ url: "/pages/login/index" });
		}, 1000);
	}

	setTimeout(() => {
		isRedirectingToLogin = false;
	}, 3000);
}

// 向 HTTP 层注入 token 读取与 401 处理（api/request.js 不反向依赖 store）
configureRequest({ getToken, onUnauthorized: handleUnauthorized });
