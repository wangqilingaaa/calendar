/**
 * 日历数据门面 — 全部操作走后端 API。
 *
 * 只负责请求编排与写操作；事件类型/人物常量在 constants/，
 * API 模型转换与统计聚合在 selectors/calendar.js。
 *
 * 日期状态 (status) 通过后端 API（putDiaryStatus）读写，本地无缓存。
 *
 * API 模型映射：
 *   Diary { ID, date, person, event, event_remark }
 *   Event { id(apiId), type, title, count, person }
 *
 * 人物：
 * - 前端内部统一以数据库 user.id 作为人物主键；
 * - /diary 的 person 字段仍可能返回 identity_tag / username / husband / wife / both；
 * - 进入展示和统计前，会通过 normalizePersonId 归一化为统一的数据库 id。
 */
import {
	createDiary,
	updateDiary,
	queryDiaryByDay,
	queryDiaryByMonth,
	deleteDiary,
} from "@/api/diary.js";
import {
	queryGymRecordsByDay,
	queryGymRecordsByMonth,
	deleteGymRecord,
} from "@/api/gym-records.js";
import { dateKey } from "@/utils/date.js";
import { normalizePersonId } from "@/utils/person-id.js";
import {
	diaryToEvent,
	gymRecordToEvent,
	typeNameById,
} from "@/selectors/calendar.js";

/* ============ 事件 CRUD（全部异步） ============ */

/**
 * 添加事件
 * 可计数类型：每次添加都创建一条新日记，聚合时按条数统计
 */
export async function addEvent(year, month, day, eventTypeId, title, personId) {
	const date = dateKey(year, month, day);
	const typeName = typeNameById(eventTypeId);
	return createDiary({
		date,
		person: personId || "both",
		event: typeName,
		eventRemark: title || "",
	});
}

/** 删除事件（按 API ID） */
export async function removeEvent(apiId) {
	return deleteDiary(apiId);
}

/**
 * 修改事件
 * PUT /diary/:id，date 使用 yyyy-mm-dd；未传字段保持原值。
 * 这里不传 attachments，避免清空原附件。
 */
export async function updateEvent(
	apiId,
	date,
	eventTypeId,
	title,
	person,
) {
	return updateDiary(apiId, {
		date,
		person: person || "",
		event: typeNameById(eventTypeId),
		event_remark: title || "",
	});
}

/** 减少可计数事件 = 删除最新一条同类型、同备注、同人物的日记 */
export async function decrementEvent(
	year,
	month,
	day,
	eventTypeId,
	title,
	personId,
	persons = [],
) {
	const date = dateKey(year, month, day);
	const typeName = typeNameById(eventTypeId);
	const result = await queryDiaryByDay(date);
	if (!result || !result.diaries) return;

	const diaries = result.diaries
		.filter((d) => {
			if (d.event !== typeName) return false;
			if (title && (d.event_remark || d.event) !== title) return false;
			if (personId) {
				const diaryPerson = normalizePersonId(
					d.person || "both",
					persons,
				);
				if (diaryPerson !== personId) return false;
			}
			return true;
		})
		.sort((a, b) => b.ID - a.ID); // 最新在前

	if (diaries.length > 0) {
		await deleteDiary(diaries[0].ID);
	}
}

/** 清空某天所有事件（日记事件 + 结构化健身记录） */
export async function clearDateEvents(year, month, day) {
	const date = dateKey(year, month, day);
	const [result, gymResult] = await Promise.all([
		queryDiaryByDay(date),
		queryGymRecordsByDay(date).catch(() => null),
	]);
	if (result && result.diaries) {
		for (const d of result.diaries) {
			await deleteDiary(d.ID);
		}
	}
	if (gymResult && gymResult.records) {
		for (const record of gymResult.records) {
			await deleteGymRecord(record.id);
		}
	}
}

/* ============ 查询（返回本地事件格式） ============ */

/** 获取某个月全部数据，按日期分组（日记事件 + 结构化健身记录） */
export async function getMonthData(year, month) {
	const monthStr = `${year}-${String(month + 1).padStart(2, "0")}`;
	try {
		const [result, gymResult] = await Promise.all([
			queryDiaryByMonth(monthStr),
			queryGymRecordsByMonth(monthStr).catch(() => null),
		]);

		const map = {};
		if (result && result.days) {
			result.days.forEach((dayGroup) => {
				map[dayGroup.date] = {
					status: dayGroup.daily_status,
					events: (dayGroup.diaries || []).map(diaryToEvent),
				};
			});
		}
		if (gymResult && gymResult.records) {
			gymResult.records.forEach((record) => {
				const key = record.date;
				if (!key) return;
				if (!map[key]) {
					map[key] = { status: undefined, events: [] };
				}
				map[key].events.push(gymRecordToEvent(record));
			});
		}
		return map;
	} catch (_) {
		return {};
	}
}

/** 获取日期范围内所有事件（日记 + 健身记录，扁平列表） */
export async function getDateRangeEvents(startKey, endKey) {
	// 简化：按月拉取然后过滤
	const [sy, sm] = startKey.split("-").map(Number);
	const [ey, em] = endKey.split("-").map(Number);
	const all = [];

	for (let y = sy; y <= ey; y++) {
		const mStart = y === sy ? sm : 1;
		const mEnd = y === ey ? em : 12;
		for (let m = mStart; m <= mEnd; m++) {
			const monthStr = `${y}-${String(m).padStart(2, "0")}`;
			const [result, gymResult] = await Promise.all([
				queryDiaryByMonth(monthStr).catch(() => null),
				queryGymRecordsByMonth(monthStr).catch(() => null),
			]);
			if (result && result.days) {
				result.days.forEach((day) => {
					if (day.date >= startKey && day.date <= endKey) {
						(day.diaries || []).forEach((d) => {
							all.push({
								...diaryToEvent(d),
								date: day.date,
							});
						});
					}
				});
			}
			if (gymResult && gymResult.records) {
				gymResult.records.forEach((record) => {
					if (record.date >= startKey && record.date <= endKey) {
						all.push(gymRecordToEvent(record));
					}
				});
			}
		}
	}
	return all;
}
