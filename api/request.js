/**
 * HTTP 请求封装 — 基于 uni.request
 *
 * 约定：
 * - 后端统一响应 { code: 0, message: "success", data: ... }
 * - code !== 0 视为业务错误，抛出异常
 * - code === 401 视为 token 过期/无效，自动清理登录态并跳转登录页
 * - 自动从 storage 注入 Authorization: Bearer <token>
 */
import { API_BASE } from "./config.js";
import {
	sessionGet,
	sessionSet,
	sessionRemove,
	SESSION_TOKEN_KEY,
	SESSION_USER_KEY,
} from "@/utils/session.js";

const STORAGE_TOKEN_KEY = "auth_token";
const STORAGE_USER_KEY = "auth_user";

/** 与后端约定的 token 过期/无效状态码，若后端使用其他值请修改此处 */
const UNAUTHORIZED_CODE = 401;

/** 防止并发 401 请求时重复提示和跳转 */
let isRedirectingToLogin = false;

/**
 * 获取存储的 token。
 * 会话级（未勾选「记住我」）优先，保证两类登录态同时存在时取到的是本次会话的那份。
 */
function getToken() {
	const sessionToken = sessionGet(SESSION_TOKEN_KEY);
	if (sessionToken) return sessionToken;
	try {
		return uni.getStorageSync(STORAGE_TOKEN_KEY) || "";
	} catch (_) {
		return "";
	}
}

/**
 * 保存 token。
 * @param {string} token
 * @param {boolean} [remember=true] false 时只写 sessionStorage，关闭应用/标签页即失效
 */
export function saveToken(token, remember = true) {
	if (remember) {
		sessionRemove(SESSION_TOKEN_KEY);
		uni.setStorageSync(STORAGE_TOKEN_KEY, token);
		return;
	}
	// sessionStorage 不可用时退回持久化，避免登录后立刻丢登录态
	if (sessionSet(SESSION_TOKEN_KEY, token)) {
		try {
			uni.removeStorageSync(STORAGE_TOKEN_KEY);
		} catch (_) {
			/* ignore */
		}
		return;
	}
	uni.setStorageSync(STORAGE_TOKEN_KEY, token);
}

/** 清除 token（两种存储都清） */
export function clearToken() {
	sessionRemove(SESSION_TOKEN_KEY);
	try {
		uni.removeStorageSync(STORAGE_TOKEN_KEY);
	} catch (_) {
		/* ignore */
	}
}

/** 是否已登录 */
export function isLoggedIn() {
	return !!getToken();
}

/** 处理 token 失效：清状态、提示、跳转登录页 */
function handleUnauthorized() {
	if (isRedirectingToLogin) return;
	isRedirectingToLogin = true;

	clearToken();
	try {
		uni.removeStorageSync(STORAGE_USER_KEY);
	} catch (_) {}
	sessionRemove(SESSION_USER_KEY);

	uni.showToast({
		title: "登录已过期，请重新登录",
		icon: "none",
		duration: 2000,
	});

	const pages = getCurrentPages();
	const currentRoute = pages.length ? pages[pages.length - 1].route : "";
	if (currentRoute !== "pages/login/index") {
		setTimeout(() => {
			uni.reLaunch({ url: "/pages/login/index" });
		}, 1000);
	}

	setTimeout(() => {
		isRedirectingToLogin = false;
	}, 3000);
}

/**
 * 发起请求
 * @param {string} method  GET|POST|DELETE
 * @param {string} url     路径，如 "/diary"
 * @param {object} data    body（GET 时转为 query params）
 * @param {object} options 额外选项
 * @param {boolean} [options.needAuth=true] 是否注入 token
 * @param {boolean} [options.silent=false] 业务失败时是否不弹 toast
 * @param {boolean} [options.authGuard=true] 收到 401 时是否按「登录过期」处理。
 *        登录/注册接口自身会用 401 表示账号密码错误（后端实测：HTTP 401 + code:-1），
 *        这类请求必须传 false，否则会被误判成过期而清登录态、弹过期提示。
 */
function request(method, url, data = {}, options = {}) {
	const { needAuth = true, silent = false, authGuard = true } = options;

	const fullUrl = API_BASE + url;

	// 🔍 调试日志
	console.log(`[API] ${method} ${fullUrl}`, data);

	const header = { "Content-Type": "application/json" };
	if (needAuth) {
		const token = getToken();
		if (token) header["Authorization"] = "Bearer " + token;
	}

	return new Promise((resolve, reject) => {
		uni.request({
			url: fullUrl,
			method,
			header,
			data,
			success(res) {
				console.log(
					`[API] ${method} ${fullUrl} →`,
					res.statusCode,
					JSON.stringify(res.data).substring(0, 200),
				);
				const body = res.data;

				// token 过期/无效：优先以 HTTP 401 或业务码 401 判断
				if (
					res.statusCode === 401 ||
					(body && body.code === UNAUTHORIZED_CODE)
				) {
					const msg =
						(body && body.message) || "登录已过期，请重新登录";
					if (authGuard) {
						handleUnauthorized();
					} else {
						// 登录/注册自身的失败：交由调用方做内联提示，不清登录态
						console.warn(`[API] 认证失败: ${msg}`);
						if (!silent) uni.showToast({ title: msg, icon: "none" });
					}
					reject(new Error(msg));
					return;
				}

				if (body && body.code === 0) {
					resolve(body.data);
				} else {
					const msg = (body && body.message) || "请求失败";
					console.warn(`[API] 业务错误: ${msg}`);
					if (!silent) uni.showToast({ title: msg, icon: "none" });
					reject(new Error(msg));
				}
			},
			fail(err) {
				console.error(
					`[API] ${method} ${fullUrl} 网络错误:`,
					JSON.stringify(err),
				);
				if (!silent) {
					uni.showToast({
						title: "网络异常 " + (err.errMsg || ""),
						icon: "none",
						duration: 3000,
					});
				}
				reject(err);
			},
		});
	});
}

/** 快捷方法 */
export const get = (url, params, opts) => request("GET", url, params, opts);
export const post = (url, data, opts) => request("POST", url, data, opts);
export const del = (url, data, opts) => request("DELETE", url, data, opts);
export const put = (url, data, opts) => request("PUT", url, data, opts);
