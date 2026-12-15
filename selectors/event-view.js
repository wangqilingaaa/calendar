/**
 * 事件展示选择器（纯函数，唯一合并规则）。
 *
 * 规则：
 * - 结构化健身记录（source === "gym"）每条独立展示，不参与合并，count 固定 0；
 * - 可计数类型按「类型 | 人物 | 备注」合并为一行，count 为组内条数，
 *   createdAt 取组内最早一条，保证加减计数后整组位置稳定；
 * - 其他类型单条展示，count 固定 0；
 * - 统一按 createdAt 倒序，时间相同或缺失时按类型名排序。
 */
import { EVENT_TYPES } from "@/constants/event-types.js";
import { normalizePersonId } from "@/utils/person-id.js";
import {
	gymTrackingLabel,
	parseExerciseTitle,
	summarizeGymSets,
} from "@/utils/exercise.js";

function findType(typeId, eventTypes) {
	return eventTypes.find((item) => item.id === typeId) || null;
}

/** 解析 createdAt 为毫秒时间戳；缺失或无法解析时返回 0 */
export function eventTime(ev) {
	if (!ev || !ev.createdAt) return 0;
	const t = new Date(ev.createdAt).getTime();
	return isNaN(t) ? 0 : t;
}

/**
 * 把原始事件列表合并为展示行（不做展示文案拼装）。
 * @param {Array} rawEvents
 * @param {Array} persons 动态人物列表
 * @param {Array} eventTypes 事件类型配置（默认 EVENT_TYPES）
 */
export function mergeEventsForDisplay(
	rawEvents = [],
	persons = [],
	eventTypes = EVENT_TYPES,
) {
	const merged = [];
	const typeMap = {};

	(rawEvents || []).forEach((event) => {
		const type = findType(event.type, eventTypes);
		const personId = normalizePersonId(event.person || "both", persons);
		if (event.source === "gym") {
			merged.push({ ...event, person: personId, count: 0 });
			return;
		}
		if (type && type.countable) {
			const key = event.type + "|" + personId + "|" + event.title;
			if (typeMap[key]) {
				typeMap[key].count++;
				const groupTime = eventTime(typeMap[key]);
				const t = eventTime(event);
				if (t && (!groupTime || t < groupTime)) {
					typeMap[key].createdAt = event.createdAt;
				}
			} else {
				typeMap[key] = { ...event, person: personId, count: 1 };
			}
		} else {
			merged.push({ ...event, person: personId, count: 0 });
		}
	});

	Object.values(typeMap).forEach((value) => merged.push(value));
	merged.sort((a, b) => {
		const diff = eventTime(b) - eventTime(a);
		if (diff !== 0) return diff;
		return String(a.type).localeCompare(String(b.type));
	});
	return merged;
}

/**
 * 找出某一行在原始事件里对应的全部记录。
 *
 * 可计数类型在列表里是合并展示的（一行 = N 条同类型/同人物/同备注的日记），
 * 而合并行只保留了组内第一条的 id，所以删除/批量修改必须回到原始事件里按
 * 「类型 + 人物 + 备注」把整组捞出来，不能只操作 event.id。
 * 结构化健身记录（gym）不参与合并，不走这里。
 */
export function findEventGroupRecords(rawEvents = [], event, persons = []) {
	if (!event || event.source === "gym") return [];
	const targetPerson = String(
		normalizePersonId(event.person || "both", persons),
	);
	const targetTitle = event.title || "";
	return (rawEvents || []).filter((raw) => {
		if (raw.source === "gym") return false;
		if (raw.type !== event.type) return false;
		if ((raw.title || "") !== targetTitle) return false;
		return (
			String(normalizePersonId(raw.person || "both", persons)) ===
			targetPerson
		);
	});
}

/**
 * 由合并后的展示行生成展示视图字段（标题 / 指标摘要 / 备注 / 类型标签）。
 * @returns {Array<{ev, title, metrics, kindLabel?, note}>}
 */
export function buildEventViewRows(mergedEvents = [], eventTypes = EVENT_TYPES) {
	return (mergedEvents || []).map((ev) => {
		const type = findType(ev.type, eventTypes);
		const typeName = type ? type.name : "自定义";

		if (ev.source === "gym") {
			const summary = summarizeGymSets(ev.sets, ev.trackingType);
			return {
				ev,
				title: ev.action || typeName,
				metrics: summary.text,
				kindLabel: gymTrackingLabel(ev.trackingType || summary.kind),
				note: ev.note || "",
			};
		}

		const parsed = ev.type === "exercise" ? parseExerciseTitle(ev.title) : null;
		const info = parsed && (parsed.hasMetrics || parsed.weight) ? parsed : null;
		const metrics = info
			? [
					info.hasMetrics ? `${info.sets}组×${info.reps}次` : "",
					info.weight ? `${info.weight}kg` : "",
				]
					.filter(Boolean)
					.join(" · ")
			: "";
		return {
			ev,
			title: info ? info.action || typeName : ev.title,
			metrics,
			note: info ? info.note || "" : "",
		};
	});
}

/** 合并 + 生成展示视图（一次性返回，供页面/弹窗复用） */
export function buildEventViews(
	rawEvents = [],
	persons = [],
	eventTypes = EVENT_TYPES,
) {
	const events = mergeEventsForDisplay(rawEvents, persons, eventTypes);
	return {
		events,
		rows: buildEventViewRows(events, eventTypes),
	};
}
