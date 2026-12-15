/**
 * 人物主键归一化纯工具（唯一实现）。
 *
 * 规则：
 * - 前端人物主键统一使用数据库 user.id；"共同"固定为 "both"。
 * - 兼容输入：数据库 id、后端/历史值（identity_tag / username / husband / wife / both）、
 *   展示名（如「共同」「老公」「老婆」）。
 * - 业务主链路完成归一化后只流转数据库 id。
 */
import { LEGACY_PERSONS } from "@/constants/persons.js";

/** 仅按数据库 id 查找人物配置（先动态列表，后历史兜底） */
export function findPersonById(personId, persons = []) {
	if (!personId) return null;
	const target = String(personId);
	return (
		persons.find((item) => String(item.id) === target) ||
		LEGACY_PERSONS.find((item) => String(item.id) === target) ||
		null
	);
}

/** 将任意人物输入归一化为统一的数据库 person id */
export function normalizePersonId(raw, persons = []) {
	if (!raw) return "both";
	const text = String(raw).trim();
	if (!text) return "both";

	const byId = findPersonById(text, persons);
	if (byId) return byId.id;

	const byValue =
		persons.find(
			(item) =>
				String(item.personValue || item.id) === text ||
				item.name === text,
		) || null;
	if (byValue) return byValue.id;

	const byName = LEGACY_PERSONS.find((item) => item.name === text) || null;
	if (byName) return byName.id;

	return "both";
}

/**
 * 将前端数据库 person id 转换为接口提交值。
 * 优先使用 personValue，以兼容后端仍可能返回/接受 identity_tag 的情况。
 */
export function toPersonPayload(personId, persons = []) {
	const person = findPersonById(personId, persons);
	if (!person) return personId || "both";
	return person.personValue || person.id;
}
