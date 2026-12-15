/**
 * 事件写操作编排（日期详情弹窗使用的业务动作）。
 *
 * 负责把「是否修改、合并组批量更新、字段载荷转换、错误吞掉后返回结果」
 * 等规则从组件中抽出；组件只负责表单状态、确认弹窗与刷新通知。
 * 约定：动作不抛网络错误，统一返回 { ok, unchanged, movedDate }。
 */
import {
	addEvent,
	updateEvent,
	removeEvent,
	decrementEvent,
	clearDateEvents,
} from "@/store/calendar.js";
import {
	createGymRecord,
	updateGymRecord,
	deleteGymRecord,
} from "@/api/gym-records.js";
import { putDiaryStatus } from "@/api/diary.js";
import { EVENT_TYPES } from "@/constants/event-types.js";
import { dateKey } from "@/utils/date.js";
import {
	normalizePersonId,
	toPersonPayload,
} from "@/utils/person-id.js";
import { serializeGymSets } from "@/utils/exercise.js";
import { findEventGroupRecords } from "@/selectors/event-view.js";

function isCountableType(typeId) {
	const type = EVENT_TYPES.find((item) => item.id === typeId);
	return type ? type.countable : false;
}

function personPayloadOf(personId, persons) {
	const normalized = normalizePersonId(personId || "both", persons);
	return {
		normalized,
		payload: toPersonPayload(normalized, persons),
	};
}

/** 修改某天的日期状态 */
export async function changeDiaryStatus(year, month, day, statusId) {
	const key = dateKey(year, month, day);
	return putDiaryStatus({
		date: key,
		status: statusId,
		status_remark: "",
	});
}

/**
 * 保存健身记录（新增 / 编辑）。
 * @returns {Promise<{ok: boolean, unchanged?: boolean, movedDate?: boolean}>}
 */
export async function saveGymRecordAction({
	year,
	month,
	day,
	persons,
	personId,
	date,
	payload,
	original,
}) {
	const { normalized, payload: personPayload } = personPayloadOf(
		personId,
		persons,
	);
	const todayKey = dateKey(year, month, day);
	const recordDate = date || todayKey;
	const body = {
		date: recordDate,
		person: personPayload,
		action: payload.action,
		trackingType: payload.trackingType || "",
		sets: Array.isArray(payload.sets) ? payload.sets : [],
		note: payload.note || "",
	};

	if (original) {
		// 没有任何修改时直接退出编辑，避免无谓请求
		if (
			original.action === body.action &&
			original.person === normalized &&
			serializeGymSets(original.sets) === serializeGymSets(body.sets) &&
			(original.note || "") === body.note &&
			recordDate === todayKey
		) {
			return { ok: true, unchanged: true, movedDate: false };
		}
		try {
			await updateGymRecord(original.id, body);
		} catch (_) {
			// 请求层已提示错误，保留编辑态方便重试
			return { ok: false };
		}
		return { ok: true, unchanged: false, movedDate: recordDate !== todayKey };
	}

	try {
		await createGymRecord(body);
	} catch (_) {
		return { ok: false };
	}
	return { ok: true, unchanged: false, movedDate: false };
}

/**
 * 保存日记事件（新增 / 编辑，可计数合并组一起修改）。
 * @returns {Promise<{ok: boolean, unchanged?: boolean, movedDate?: boolean}>}
 */
export async function saveDiaryEventAction({
	year,
	month,
	day,
	persons,
	personId,
	typeId,
	title,
	date,
	original,
	rawEvents,
}) {
	const { normalized, payload: personPayload } = personPayloadOf(
		personId,
		persons,
	);
	const todayKey = dateKey(year, month, day);
	const targetDate = date || todayKey;

	if (original) {
		// 没有任何修改时直接退出编辑，避免无谓请求
		if (
			original.type === typeId &&
			original.person === normalized &&
			original.title === title &&
			targetDate === todayKey
		) {
			return { ok: true, unchanged: true, movedDate: false };
		}

		// 可计数的合并行：把组内全部记录一起改成同一份（日期/类型/备注/人物），
		// 否则只改第一条会让这一行分裂成「1 条新 + N-1 条旧」。
		const group =
			isCountableType(original.type)
				? findEventGroupRecords(rawEvents || [], original, persons)
				: [];
		const targetIds =
			group.length > 1 ? group.map((record) => record.id) : [original.id];

		try {
			for (const id of targetIds) {
				await updateEvent(
					id,
					targetDate,
					typeId,
					title,
					personPayload,
				);
			}
		} catch (_) {
			// 请求层已提示错误，保留编辑态方便重试
			return { ok: false };
		}
		return { ok: true, unchanged: false, movedDate: targetDate !== todayKey };
	}

	try {
		await addEvent(year, month, day, typeId, title, personPayload);
	} catch (_) {
		return { ok: false };
	}
	return { ok: true, unchanged: false, movedDate: false };
}

/** 增加一条同类型事件（可计数合并行的 +） */
export async function incrementDateEvent({ year, month, day, persons, event }) {
	const { payload } = personPayloadOf(event.person || "both", persons);
	return addEvent(year, month, day, event.type, event.title, payload);
}

/** 减少一条事件（可计数合并行的 -；健身记录直接删除该条记录） */
export async function decrementDateEvent({ year, month, day, persons, event }) {
	if (event.source === "gym") {
		return deleteGymRecord(event.id);
	}
	// 同一天可能有多种运动记录，需要带上备注和人物才能精确减少对应那一行
	return decrementEvent(
		year,
		month,
		day,
		event.type,
		event.title,
		event.person,
		persons,
	);
}

/** 删除整行事件（合并行删除组内全部记录；健身记录删除本条） */
export async function deleteDateEvent({
	year,
	month,
	day,
	persons,
	event,
	rawEvents,
}) {
	if (event.source === "gym") {
		return deleteGymRecord(event.id);
	}
	const group = isCountableType(event.type)
		? findEventGroupRecords(rawEvents || [], event, persons)
		: [];
	if (group.length > 1) {
		// 逐条删除，删完统一刷新一次，避免中间态让列表闪烁
		for (const record of group) {
			await removeEvent(record.id);
		}
		return;
	}
	return removeEvent(event.id);
}

/** 清空某天全部事件（日记 + 健身记录） */
export async function clearDateEventsAction(year, month, day) {
	return clearDateEvents(year, month, day);
}
