/**
 * 认证相关 API
 */
import { post, put } from "./request.js";

/**
 * 登录 / 注册共用选项。
 *
 * - authGuard: false —— 这两个接口自己会用 HTTP 401 表示「账号密码错误」
 *   （后端实测返回 HTTP 401 + { code: -1, message: "record not found" }），
 *   不能按「登录已过期」处理，否则会清掉登录态并弹出过期提示。
 * - silent: true —— 错误由登录页做内联提示，不弹全局 toast。
 * - 这里不再存 token：登录页统一走 setAuth(token, user, remember)，
 *   由它决定写持久化存储还是会话存储。
 */
const AUTH_OPTIONS = { needAuth: false, silent: true, authGuard: false };

/** 注册（identity_tag 和 gender 可选） */
export function register(username, password, identity_tag, gender) {
	const body = { username, password };
	if (identity_tag) body.identity_tag = identity_tag;
	if (gender) body.gender = gender;
	return post("/user/register", body, AUTH_OPTIONS);
}

/** 修改用户资料（identity_tag / gender，均可为空表示清除） */
export function updateProfile(userId, data = {}) {
	return put("/user/" + userId, data);
}

/** 登录 */
export function login(username, password) {
	return post("/user/login", { username, password }, AUTH_OPTIONS);
}
