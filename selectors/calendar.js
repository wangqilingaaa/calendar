/**
 * 日历选择器（纯函数）。
 *
 * 负责 API 模型 → 本地事件模型转换，以及按人物 → 类别的统计聚合；
 * 不依赖网络与 uni 运行环境，可在 Node 中直接单测。
 */
import { EVENT_TYPES } from "@/constants/event-types.js";
import { LEGACY_PERSONS } from "@/constants/persons.js";
import { normalizePersonId } from "@/utils/person-id.js";
import { summarizeGymSets } from "@/utils/exercise.js";

/* ============ 类型 ↔ 名称互查 ============ */

export function typeNameById(id) {
	const t = EVENT_TYPES.find((item) => item.id === id);
	return t ? t.name : "自定义";
}

export function typeIdByName(name) {
	const t = EVENT_TYPES.find((item) => item.name === name);
	return t ? t.id : "custom";
}

/* ============ API → 本地模型转换 ============ */

/** 将 API 日记转换为本地事件 */
export function diaryToEvent(d) {
	return {
		id: d.ID,
		source: "diary",
		type: typeIdByName(d.event),
		title: d.event_remark || d.event,
		count: 1,
		person: d.person || "both",
		createdAt: d.CreatedAt || "",
	};
}

/**
 * 将结构化健身记录转换为本地事件。
 * 每条记录独立展示（count 固定为 0，不参与同类合并和加减计数），
 * 编辑与删除直接走健身记录接口。组明细原样保留，展示文本由 summarizeGymSets 生成。
 */
export function gymRecordToEvent(record) {
	const sets = Array.isArray(record.sets) ? record.sets : [];
	// tracking_type 来自动作库（后端读时附带）；缺失时按组明细形态推断
	const summary = summarizeGymSets(sets, record.tracking_type || "");
	const titleParts = [record.action_name, summary.text, record.note].filter(
		Boolean,
	);
	return {
		id: record.id,
		source: "gym",
		type: "exercise",
		title: titleParts.join(" · "),
		action: record.action_name,
		sets,
		trackingType: record.tracking_type || summary.kind,
		note: record.note || "",
		count: 0,
		person: record.person || "both",
		createdAt: record.created_at || "",
		date: record.date || "",
	};
}

/* ============ 统计聚合 ============ */

/** 按人物→类别聚合（persons 可传入动态列表，兜底 LEGACY_PERSONS） */
export function aggregateByPersonThenType(events, persons = []) {
	// 兼容老选项：以动态人物列表为主，补充 legacy PERSONS（老公/老婆/共同），
	// 让历史值在被 normalizePersonId 归一化后仍能正确显示。
	const seed = persons.slice();
	LEGACY_PERSONS.forEach((p) => {
		if (!seed.find((s) => s.id === p.id)) seed.push(p);
	});

	const result = {};
	seed.forEach((p) => {
		result[p.id] = {
			id: p.id,
			name: p.name,
			color: p.color,
			total: 0,
			types: {},
		};
		EVENT_TYPES.forEach((t) => {
			result[p.id].types[t.id] = {
				id: t.id,
				name: t.name,
				color: t.color,
				total: 0,
				countable: t.countable,
			};
		});
	});
	(events || []).forEach((ev) => {
		const pid = normalizePersonId(ev.person || "both", persons);
		const tid = ev.type;
		// 归一化后的 person id 不在列表中时动态补一条，避免异常数据丢失
		if (!result[pid]) {
			result[pid] = {
				id: pid,
				name: pid,
				color: "#9B59B6",
				total: 0,
				types: {},
			};
			EVENT_TYPES.forEach((t) => {
				result[pid].types[t.id] = {
					id: t.id,
					name: t.name,
					color: t.color,
					total: 0,
					countable: t.countable,
				};
			});
		}
		if (result[pid] && result[pid].types[tid]) {
			result[pid].total++;
			result[pid].types[tid].total++;
		}
	});
	return Object.values(result)
		.filter((p) => p.total > 0)
		.map((p) => ({
			...p,
			types: Object.values(p.types).filter((t) => t.total > 0),
		}));
}
