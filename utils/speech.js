/**
 * 语音识别能力封装（平台能力适配）。
 *
 * 目前仅微信小程序支持：使用微信同声传译插件 WechatSI。
 * 其他平台调用返回 null，由调用方降级提示。
 */

let recognitionManager = null;

/** 获取微信同声传译语音识别管理器（仅微信小程序可用） */
export function getSpeechRecognitionManager() {
	// #ifdef MP-WEIXIN
	if (!recognitionManager) {
		// 非微信小程序运行时没有 requirePlugin，安全降级为 null
		if (typeof requirePlugin !== "function") return null;
		const plugin = requirePlugin("WechatSI");
		recognitionManager = plugin.getRecordRecognitionManager();
	}
	// #endif
	return recognitionManager;
}
