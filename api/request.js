/**
 * HTTP 请求封装 — 基于 uni.request
 *
 * 约定：
 * - 后端统一响应 { code: 0, message: "success", data: ... }
 * - code !== 0 视为业务错误，抛出异常
 * - HTTP 401 或业务码 401 交给注入的 onUnauthorized 处理（清登录态 / 跳转由 store/auth.js 负责）
 * - Token 通过注入的 getToken 获取，本模块不直接读写存储、不跳转页面
 */
import { API_BASE } from "./config.js";

const UNAUTHORIZED_CODE = 401;

let tokenProvider = () => "";
let unauthorizedHandler = null;

/**
 * 注入鉴权依赖（由 store/auth.js 在模块加载时调用）。
 * @param {object} options
 * @param {() => string} [options.getToken] 返回当前 token
 * @param {() => void} [options.onUnauthorized] 收到 401 时的统一处理
 */
export function configureRequest(options = {}) {
	if (typeof options.getToken === "function") {
		tokenProvider = options.getToken;
	}
	if (typeof options.onUnauthorized === "function") {
		unauthorizedHandler = options.onUnauthorized;
	}
}

function getAuthToken() {
	try {
		return tokenProvider() || "";
	} catch (_) {
		return "";
	}
}

/**
 * 发起请求
 * @param {string} method  GET|POST|PUT|DELETE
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
		const token = getAuthToken();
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
						if (unauthorizedHandler) {
							unauthorizedHandler();
						} else if (!silent) {
							// 未注入处理器时至少给出提示，避免静默失败
							uni.showToast({ title: msg, icon: "none" });
						}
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
