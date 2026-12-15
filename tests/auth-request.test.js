import test from "node:test";
import assert from "node:assert/strict";

test("auth storage & request dependency injection", async () => {
	const local = new Map();
	const session = new Map();
	globalThis.sessionStorage = {
		getItem: (k) => (session.has(k) ? session.get(k) : null),
		setItem: (k, v) => session.set(k, String(v)),
		removeItem: (k) => session.delete(k),
	};
	const toasts = [];
	const relaunches = [];
	globalThis.getCurrentPages = () => [{ route: "pages/index/index" }];
	let requestOptions = null;
	let nextResponse = { statusCode: 200, data: { code: 0, message: "ok", data: { ok: true } } };
	globalThis.uni = {
		getStorageSync: (k) => (local.has(k) ? local.get(k) : ""),
		setStorageSync: (k, v) => local.set(k, v),
		removeStorageSync: (k) => local.delete(k),
		showToast: (opts) => toasts.push(opts),
		reLaunch: (opts) => relaunches.push(opts),
		request: (opts) => {
			requestOptions = opts;
			opts.success(nextResponse);
		},
	};

	const auth = await import("@/store/auth.js");
	const { get, post } = await import("@/api/request.js");

	// 记住我：写持久化并清会话
	auth.setAuth("token-a", { id: 1, username: "u1", identity_tag: "老公", gender: "男", extra: "x" }, true);
	assert.equal(auth.getToken(), "token-a");
	assert.equal(auth.isLoggedIn(), true);
	assert.equal(local.get("auth_token"), "token-a");
	assert.equal(session.has("auth_token_session"), false);
	assert.deepEqual(JSON.parse(local.get("auth_user")), { id: 1, username: "u1", identity_tag: "老公", gender: "男" });

	// 不记住：写会话并清持久化；更新用户信息写回会话
	auth.setAuth("token-b", { id: 2, username: "u2", identity_tag: "老婆", gender: "" }, false);
	assert.equal(auth.getToken(), "token-b");
	assert.equal(local.has("auth_token"), false);
	assert.equal(session.get("auth_token_session"), "token-b");
	assert.equal(local.has("auth_user"), false);
	assert.equal(JSON.parse(session.get("auth_user_session")).username, "u2");
	const merged = auth.updateUserFields({ gender: "女" });
	assert.equal(merged.gender, "女");
	assert.equal(JSON.parse(session.get("auth_user_session")).gender, "女");

	// 请求注入 token 并解析 code 0
	const data = await get("/diary", { date: "2026-12-15" });
	assert.deepEqual(data, { ok: true });
	assert.equal(requestOptions.header.Authorization, "Bearer token-b");

	// authGuard:false 的 401 只提示，不清登录态
	nextResponse = { statusCode: 401, data: { code: -1, message: "账号或密码错误" } };
	await assert.rejects(() => post("/login", {}, { authGuard: false }), /账号或密码错误/);
	assert.equal(auth.getToken(), "token-b");
	assert.equal(toasts.at(-1).title, "账号或密码错误");
	assert.equal(relaunches.length, 0);

	// authGuard:true 的 401 触发注入的清态与跳转
	nextResponse = { statusCode: 401, data: { code: 401, message: "登录已过期，请重新登录" } };
	await assert.rejects(() => get("/diary"), /登录已过期/);
	assert.equal(auth.getToken(), "");
	assert.equal(auth.getUser(), null);
	assert.equal(session.has("auth_token_session"), false);
	assert.equal(local.has("auth_user"), false);
	assert.equal(toasts.at(-1).title, "登录已过期，请重新登录");
	await new Promise((r) => setTimeout(r, 1100));
	assert.equal(relaunches.at(-1).url, "/pages/login/index");

	// 静默业务错误 / 网络异常不弹 toast
	nextResponse = { statusCode: 200, data: { code: 500, message: "业务失败" } };
	await assert.rejects(() => get("/x", {}, { silent: true }), /业务失败/);
	const toastCount = toasts.length;
	globalThis.uni.request = (opts) => opts.fail({ errMsg: "timeout" });
	await assert.rejects(() => get("/x", {}, { silent: true }));
	assert.equal(toasts.length, toastCount);
});
