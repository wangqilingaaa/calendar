/**
 * 会话级存储（sessionStorage）。
 *
 * 「记住我」未勾选时，token 与用户信息只写这里：关闭标签页 / 应用即失效，
 * 下次进入需要重新登录。勾选时仍然走 uni 的持久化存储（localStorage）。
 *
 * App 端页面跑在 webview 里，sessionStorage 同样可用；
 * 万一取不到（极端环境），所有方法都安全降级，调用方回退到持久化存储。
 */

function store() {
	try {
		return typeof sessionStorage !== "undefined" ? sessionStorage : null;
	} catch (_) {
		return null;
	}
}

export function sessionGet(key) {
	const s = store();
	if (!s) return "";
	try {
		return s.getItem(key) || "";
	} catch (_) {
		return "";
	}
}

/** 写入成功返回 true；不可用时返回 false，调用方需回退到持久化存储 */
export function sessionSet(key, value) {
	const s = store();
	if (!s) return false;
	try {
		s.setItem(key, value);
		return true;
	} catch (_) {
		return false;
	}
}

export function sessionRemove(key) {
	const s = store();
	if (!s) return;
	try {
		s.removeItem(key);
	} catch (_) {
		/* ignore */
	}
}

/** 会话级 token / 用户信息的 key，与 request.js / store/auth.js 的持久化 key 一一对应 */
export const SESSION_TOKEN_KEY = "auth_token_session";
export const SESSION_USER_KEY = "auth_user_session";
