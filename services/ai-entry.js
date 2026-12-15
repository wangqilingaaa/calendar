/**
 * AI 语音/文字录入服务。
 *
 * 负责：解析自然语言 → 校验并组装日记载荷 → 调用创建接口 → 通知页面刷新。
 * UI 提示（loading / toast / modal）沿用原有文案与时机；页面只负责入口与刷新。
 */
import { createDiary } from "@/api/diary.js";
import { parseDiaryByText } from "@/api/ai.js";
import { EVENT_TYPES } from "@/constants/event-types.js";
import { normalizePersonId, toPersonPayload } from "@/utils/person-id.js";
import { normalizeExerciseRemark } from "@/utils/exercise.js";

/** 将 AI 返回的人物标识解析为前端统一使用的数据库 person id */
export function resolveAiPerson(raw, myPersonId = "both", persons = []) {
	if (!raw) return "both";
	const text = String(raw).trim();
	// 「我 / 自己 / me」统一映射到当前登录用户身份
	if (text === "我" || text === "自己" || text.toLowerCase() === "me") {
		return myPersonId;
	}
	// 其余入口统一在边界层归一化为数据库 id，业务主链路只继续使用 id。
	return normalizePersonId(text, persons);
}

/**
 * 校验 AI 解析结果并组装 createDiary 载荷（纯函数）。
 * @returns {{ok: true, payload: object} | {ok: false, title: string, content: string}}
 */
export function prepareAiDiary(data, originalText, persons = [], myPersonId = "both") {
	if (!data || !data.date || !data.event) {
		return {
			ok: false,
			title: "AI 解析不完整",
			content: "未返回日期或事件，请换个说法试试",
		};
	}

	// person：先统一归一化为前端数据库 id，再转换为接口提交值。
	const personId = resolveAiPerson(data.person, myPersonId, persons);
	const person = toPersonPayload(personId, persons);

	// event 必须是已定义的事件类型中文名
	const type = EVENT_TYPES.find((item) => item.name === data.event);
	if (!type) {
		return {
			ok: false,
			title: "事件类型不支持",
			content: `AI 返回 "${data.event}"，不在支持列表中`,
		};
	}

	const rawRemark = data.event_remark || originalText || "";
	return {
		ok: true,
		payload: {
			date: data.date,
			person,
			event: data.event,
			// AI 返回的运动备注格式不固定，入库前统一成「动作 · N组×M次 · Xkg · 备注」
			eventRemark:
				type.id === "exercise"
					? normalizeExerciseRemark(rawRemark)
					: rawRemark,
			attachments: Array.isArray(data.attachments) ? data.attachments : [],
		},
	};
}

/**
 * 创建 AI 解析得到的日记。
 * @param {object} data AI 返回的日记参数
 * @param {string} originalText 用户原始输入（备注缺省时兜底）
 * @param {object} options { persons, myPersonId, onAdded }
 */
export async function submitAiDiary(data, originalText, options = {}) {
	const { persons = [], myPersonId = "both", onAdded } = options;
	const prepared = prepareAiDiary(data, originalText, persons, myPersonId);
	if (!prepared.ok) {
		uni.showModal({
			title: prepared.title,
			content: prepared.content,
			showCancel: false,
		});
		return { ok: false, reason: "invalid" };
	}

	try {
		uni.showLoading({ title: "添加中...", mask: true });
		await createDiary(prepared.payload);
	} catch (_) {
		uni.hideLoading();
		return { ok: false, reason: "create_failed" };
	}
	uni.hideLoading();
	uni.showToast({ title: "添加成功", icon: "success" });

	if (typeof onAdded === "function") {
		try {
			await onAdded();
		} catch (_) {
			/* 刷新失败不影响已添加结果 */
		}
	}
	return { ok: true };
}

/**
 * 处理用户输入文本：调用后端解析，再创建日记并刷新。
 * @param {string} text 用户输入/语音识别文本
 * @param {object} options { myTag, persons, myPersonId, onAdded }
 */
export async function processAiDiaryText(text, options = {}) {
	const { myTag = "", persons = [], myPersonId = "both", onAdded } = options;
	let data;
	try {
		uni.showLoading({ title: "AI 解析中...", mask: true });
		data = await parseDiaryByText(text, myTag, persons);
	} catch (_) {
		return { ok: false, reason: "parse_failed" };
	} finally {
		uni.hideLoading();
	}
	return submitAiDiary(data, text, { persons, myPersonId, onAdded });
}
