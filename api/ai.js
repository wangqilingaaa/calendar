/**
 * AI 能力 API — 通过后端代理调用大模型。
 *
 * 只负责 HTTP 请求；语音识别等平台能力在 utils/speech.js，
 * 事件类型常量在 constants/event-types.js，本模块不依赖 store。
 */

import { post } from "./request.js";
import { EVENT_TYPES } from "@/constants/event-types.js";

/** 事件类型中文名列表，供后端构造提示词 */
const EVENT_NAMES = EVENT_TYPES.map((t) => t.name);

/**
 * 调用后端解析自然语言为日记参数
 * @param {string} text 用户输入的自然语言
 * @param {string} [myIdentity] 当前登录用户的 identity_tag；告诉 AI 文本里「我」对应谁
 * @param {Array<{id: string, name: string}>} [persons] 可选的人物列表（identity_tag → 显示名），供 AI 映射到合法 person 值
 * @returns {Promise<{date: string, person: string, event: string, event_remark: string, attachments: array}>}
 */
export function parseDiaryByText(text, myIdentity, persons) {
	return post("/ai/diary/parse", {
		text,
		event_names: EVENT_NAMES,
		my_identity: myIdentity || "",
		persons: (persons || []).map((p) => p.name),
	});
}

/**
 * 根据当月数据生成自然语言示例
 * @param {object} monthData 当月数据，格式同 getMonthData 返回
 * @returns {Promise<string[]>} 示例字符串数组
 */
export function generateTipsByMonthData(monthData) {
	return post("/ai/diary/tips", {
		month_data: monthData || {},
		event_names: EVENT_NAMES,
	}).then((data) => {
		if (Array.isArray(data)) {
			return data.slice(0, 4);
		}
		if (data && Array.isArray(data.tips)) {
			return data.tips.slice(0, 4);
		}
		throw new Error("AI 返回格式异常");
	});
}
