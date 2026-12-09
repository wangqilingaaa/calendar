/**
 * 应用版本信息 — 唯一版本来源
 *
 * versionCode 是「资源版本号」，热更新判断只比这个数字：
 * - 打原生包（apk/ipa）时自增，同时同步 manifest.json 的 versionCode；
 * - 只发 wgt 热更新包时也自增，因为 wgt 里带的是新资源。
 *
 * 不要用 plus.runtime.getProperty 的 version 做判断：装了 wgt 之后它返回的是
 * wgt 内的版本，原生壳版本反而丢失；也不要用 versionName 字符串比大小，
 * "1.3.9" > "1.3.10" 在字符串比较下是成立的。
 */
import versionInfo from "@/version.json";

/** 应用标识，与 manifest.json 的 appid 保持一致 */
export const APP_ID = versionInfo.appId || "__UNI__1932AED";

/** 当前资源版本号（正整数，单调递增），热更新判断依据 */
export const CURRENT_VERSION_CODE = Number(versionInfo.versionCode) || 0;

/** 当前版本名称，仅用于展示 */
export const CURRENT_VERSION_NAME = versionInfo.versionName || "0.0.0";

/** 构建时间，便于排查线上跑的是哪一版 */
export const BUILD_TIME = versionInfo.buildTime || "";

/** 展示用版本文案，如 v1.3.12 */
export function getVersionLabel() {
	return `v${CURRENT_VERSION_NAME}`;
}
