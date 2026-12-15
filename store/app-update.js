/**
 * App 资源热更新（wgt）
 *
 * 只对 App 端生效，小程序与 H5 端调用会直接返回 null。
 *
 * 流程：检查版本 → 用户确认 → 下载 wgt → 安装 → 重启。
 * wgt 只能更新前端资源（页面/JS/CSS/static），不能更新原生插件、权限、
 * 启动图与图标；这类改动必须重新打整包，由后端把 type 标记为 native。
 */
import { reactive } from "vue";
import { checkAppUpdate } from "@/api/app-update.js";
import { API_BASE } from "@/api/config.js";
import {
	APP_ID,
	CURRENT_VERSION_CODE,
	CURRENT_VERSION_NAME,
} from "@/utils/app-version.js";

const STORAGE_DEVICE_ID = "app_device_id";
const STORAGE_FAILED_PREFIX = "app_update_failed_";
/** 同一版本连续失败超过这个次数就跳过，避免每次启动都弹窗又每次都失败 */
const MAX_FAILED_ATTEMPTS = 2;
/** 检查节流间隔：App 从后台回到前台会触发 onShow，没必要每次都请求 */
const CHECK_INTERVAL = 30 * 60 * 1000;

/** 上次检查时间戳 */
let lastCheckAt = 0;

/**
 * 更新状态，供弹窗组件直接绑定。
 * 用 reactive 而非 ref，是为了让模板里 updateState.xxx 的读取更直观。
 */
export const updateState = reactive({
	/** 是否已完成一次检查 */
	checked: false,
	/** 是否有可用更新 */
	hasUpdate: false,
	/** 后端下发的更新信息 */
	info: null,
	/** 是否正在下载 */
	downloading: false,
	/** 下载进度 0-100 */
	progress: 0,
	/** 是否正在安装 */
	installing: false,
	/** 用户选择稍后，本次启动不再打扰（强制更新时忽略此标记） */
	postponed: false,
	/** 失败原因，用于弹窗内提示 */
	error: "",
	/**
	 * 当前栈顶页面路由。
	 * 多个页面都可能挂载更新弹窗，靠它保证同一时刻只有栈顶页面的那份渲染，
	 * 否则首页与「我的」页各挂一个会出现两层遮罩。
	 */
	activePage: "",
});

/**
 * 记录当前栈顶页面，供弹窗判断自己是否该渲染。
 * 页面 onShow 时调用一次即可；取不到页面栈时清空，弹窗退化为正常显示。
 */
export function markUpdatePage() {
	try {
		const pages = getCurrentPages();
		const top = pages[pages.length - 1];
		updateState.activePage = top && top.route ? top.route : "";
	} catch (_) {
		updateState.activePage = "";
	}
}

/**
 * 页面 onShow 统一入口：标记栈顶页面并触发一次更新检查（内部有 30 分钟节流）。
 * uni-app 的页面 onShow 不会在子组件中触发，因此由页面在 onShow 里显式调用这一行。
 */
export function syncUpdateHostOnShow() {
	markUpdatePage();
	checkForUpdate();
}

/** 把当前状态整理成检查结果，避免每个分支重复拼字段 */
function buildCheckResult(extra = {}) {
	return {
		hasUpdate: !!updateState.hasUpdate,
		failed: false,
		unsupported: false,
		info: updateState.info,
		...extra,
	};
}

/**
 * 检查更新。
 * 任何失败都静默处理：更新检查绝不能影响正常使用。
 * @param {object} options { force: 忽略节流与失败标记重新检查 }
 * @returns {Promise<object>} { hasUpdate, failed, unsupported, info }
 */
export async function checkForUpdate(options = {}) {
	// #ifndef APP-PLUS
	// 小程序与 H5 没有 wgt 热更新能力，调用方据此提示「已是最新」而不是报错
	return { hasUpdate: false, failed: false, unsupported: true, info: null };
	// #endif

	// #ifdef APP-PLUS
	const { force = false } = options;
	if (updateState.downloading || updateState.installing) return buildCheckResult();
	// 30 分钟内重复触发直接复用上次结果，避免前后台切换反复请求
	if (!force && lastCheckAt && Date.now() - lastCheckAt < CHECK_INTERVAL) {
		return buildCheckResult();
	}
	lastCheckAt = Date.now();

	try {
		const platform = getPlatform();
		const data = await checkAppUpdate({
			app_id: APP_ID,
			platform,
			version_code: CURRENT_VERSION_CODE,
			version_name: CURRENT_VERSION_NAME,
			device_id: getDeviceId(),
		});
		updateState.checked = true;

		if (!data || !data.has_update) {
			updateState.hasUpdate = false;
			updateState.info = null;
			return buildCheckResult();
		}
		// 同一版本反复失败说明这台机器装不上，静默跳过，等下一版再试
		if (!force && isVersionMarkedFailed(data.version_code)) {
			updateState.hasUpdate = false;
			return buildCheckResult();
		}

		updateState.info = data;
		updateState.hasUpdate = true;
		updateState.postponed = false;
		updateState.error = "";
		return buildCheckResult();
	} catch (_) {
		updateState.checked = true;
		// 与「无更新」区分开：手动检查失败要给用户明确反馈
		return { hasUpdate: false, failed: true, unsupported: false, info: null };
	}
	// #endif
}

/**
 * 手动检查更新（「我的」页入口）。
 * 强制跳过节流与失败标记：用户主动点击时必须真的发一次请求，
 * 同时也清掉「稍后」状态，让发现的新版本能正常弹窗。
 * @returns {Promise<object>} 同 checkForUpdate
 */
export async function manualCheckUpdate() {
	updateState.postponed = false;
	return checkForUpdate({ force: true });
}

/**
 * 下载并安装更新包，安装成功后自动重启。
 * 仅 App 端可用；下载失败会累计该版本的失败次数。
 * @returns {Promise<boolean>}
 */
export function downloadAndInstall() {
	// #ifndef APP-PLUS
	return Promise.reject(new Error("仅 App 端支持热更新"));
	// #endif

	// #ifdef APP-PLUS
	const info = updateState.info;
	if (!info || !info.download_url) {
		return Promise.reject(new Error("没有可用的更新包"));
	}

	return new Promise((resolve, reject) => {
		const url = toAbsoluteURL(info.download_url);
		const filename = `_doc/calendar_update_${info.version_code}.wgt`;

		updateState.downloading = true;
		updateState.progress = 0;
		updateState.error = "";

		const handleFailure = (reason) => {
			updateState.downloading = false;
			updateState.installing = false;
			updateState.error = reason;
			markVersionFailed(info.version_code);
			reject(new Error(reason));
		};

		const task = plus.downloader.createDownload(
			url,
			{ filename, retry: 1 },
			(downloadTask, status) => {
				updateState.downloading = false;
				if (status !== 200) {
					handleFailure(`下载失败（${status}）`);
					return;
				}
				// 下载完成但体积对不上，说明传输中断，重下比装一个坏包安全
				if (info.file_size > 0 && downloadTask.downloadedSize !== info.file_size) {
					handleFailure("安装包不完整，请重试");
					return;
				}

				updateState.installing = true;
				plus.runtime.install(
					downloadTask.filename,
					{ force: false },
					() => {
						updateState.installing = false;
						clearFailedMark(info.version_code);
						// install 只是把资源解到应用目录，必须重启才会加载新资源
						setTimeout(() => plus.runtime.restart(), 300);
						resolve(true);
					},
					() => {
						handleFailure("安装失败，请重试");
					},
				);
			},
		);

		task.addEventListener("statechanged", (downloadTask) => {
			// state 3 表示下载中，用已下载字节数推算百分比
			if (downloadTask.state === 3 && downloadTask.totalSize > 0) {
				const percent = Math.floor(
					(downloadTask.downloadedSize / downloadTask.totalSize) * 100,
				);
				updateState.progress = Math.min(99, Math.max(0, percent));
			}
		});

		task.start();
	});
	// #endif
}

/** 用户选择稍后：本次启动内不再自动弹出（强制更新时由弹窗自行禁止稍后） */
export function postponeUpdate() {
	updateState.postponed = true;
}

/** 判断当前运行平台，后端据此下发对应平台的整包 */
function getPlatform() {
	try {
		const info = uni.getSystemInfoSync();
		return info.platform === "ios" ? "ios" : "android";
	} catch (_) {
		return "android";
	}
}

/** 本地设备标识，仅用于灰度分桶，不含任何个人信息 */
function getDeviceId() {
	try {
		let deviceId = uni.getStorageSync(STORAGE_DEVICE_ID);
		if (!deviceId) {
			deviceId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
			uni.setStorageSync(STORAGE_DEVICE_ID, deviceId);
		}
		return deviceId;
	} catch (_) {
		return "";
	}
}

/** 后端可能返回相对路径（未配置公网前缀时），这里补全成完整地址 */
function toAbsoluteURL(url) {
	if (/^https?:\/\//i.test(url)) return url;
	const base = String(API_BASE || "").replace(/\/+$/, "");
	const path = url.startsWith("/") ? url : `/${url}`;
	return base + path;
}

function failedKey(versionCode) {
	return STORAGE_FAILED_PREFIX + versionCode;
}

function markVersionFailed(versionCode) {
	try {
		const key = failedKey(versionCode);
		const count = Number(uni.getStorageSync(key) || 0) + 1;
		uni.setStorageSync(key, count);
	} catch (_) {}
}

function isVersionMarkedFailed(versionCode) {
	try {
		return Number(uni.getStorageSync(failedKey(versionCode)) || 0) >= MAX_FAILED_ATTEMPTS;
	} catch (_) {
		return false;
	}
}

function clearFailedMark(versionCode) {
	try {
		uni.removeStorageSync(failedKey(versionCode));
	} catch (_) {}
}
