/**
 * AI 语音录入组合函数（长按录音 → 松开识别 → 回调文本）。
 *
 * 封装平台语音识别管理器初始化、录音权限申请、时长判定与长按/点按区分；
 * 识别到的文本通过 onText 回调交给调用方（解析入库由 services/ai-entry.js 负责）。
 */
import { ref, onMounted } from "vue";
import { getSpeechRecognitionManager } from "@/utils/speech.js";

export function useAiVoice({ onText } = {}) {
	const recording = ref(false);
	const recordTip = ref("长按说话");
	const recognitionManager = ref(null);
	const recordStartTime = ref(0);
	const longPressTriggered = ref(false);

	onMounted(() => {
		// #ifdef MP-WEIXIN
		recognitionManager.value = getSpeechRecognitionManager();
		if (recognitionManager.value) {
			recognitionManager.value.onStop((res) => {
				if (!recording.value) return;
				recording.value = false;
				const duration = Date.now() - recordStartTime.value;
				if (duration < 500 || !res.result) {
					uni.showToast({ title: "说话时间太短", icon: "none" });
					return;
				}
				if (typeof onText === "function") {
					onText(res.result.trim());
				}
			});
			recognitionManager.value.onError((err) => {
				recording.value = false;
				uni.showToast({
					title: "语音识别失败 " + (err.msg || ""),
					icon: "none",
					duration: 3000,
				});
			});
		}
		// #endif
	});

	async function startRecord() {
		let supported = false;

		// #ifdef MP-WEIXIN
		supported = true;
		try {
			await uni.authorize({ scope: "scope.record" });
		} catch (e) {
			uni.showModal({
				title: "需要录音权限",
				content: "请在设置中允许使用麦克风",
				showCancel: false,
			});
			return;
		}

		if (!recognitionManager.value) {
			uni.showToast({ title: "语音识别未初始化", icon: "none" });
			return;
		}

		recording.value = true;
		recordTip.value = "松开结束";
		recordStartTime.value = Date.now();
		recognitionManager.value.start({ lang: "zh_CN" });
		// #endif

		if (!supported) {
			uni.showToast({ title: "当前平台暂不支持语音输入", icon: "none" });
		}
	}

	function stopRecord() {
		// #ifdef MP-WEIXIN
		if (recognitionManager.value) {
			recognitionManager.value.stop();
		}
		// #endif
	}

	function handleAiLongPress() {
		longPressTriggered.value = true;
		startRecord();
	}

	function handleAiTouchEnd() {
		if (recording.value) {
			recordTip.value = "识别中...";
			stopRecord();
		}
	}

	/**
	 * 处理点按：长按刚结束时吞掉这次 tap（避免误开输入弹窗）。
	 * @returns {boolean} 是否需要打开文字输入弹窗
	 */
	function consumeAiTap() {
		if (longPressTriggered.value) {
			longPressTriggered.value = false;
			return false;
		}
		return true;
	}

	return {
		recording,
		recordTip,
		startRecord,
		stopRecord,
		handleAiLongPress,
		handleAiTouchEnd,
		consumeAiTap,
	};
}
