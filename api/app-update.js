/**
 * App 版本更新接口
 *
 * 检查更新接口是公开的（不需要登录态）：
 * 用户可能因 token 过期被踢回登录页，如果更新检查要鉴权，
 * 一旦后端下发了强制更新而用户恰好未登录，就永远拿不到更新。
 */
import { get } from "./request.js";

/**
 * 查询是否有新版本
 * @param {object} params { app_id, platform, version_code, version_name, device_id }
 * @returns {Promise<object>} { has_update, type, version_code, download_url, ... }
 */
export function checkAppUpdate(params) {
	// silent：更新检查失败必须完全静默，不能在小程序/H5 端弹出网络异常提示
	return get("/app/update", params, { needAuth: false, silent: true });
}
