/**
 * 健身记录相关 API
 *
 * 健身记录采用「记录头 + 组明细」结构：一条记录包含若干组，
 * 每组用 reps/weight_kg（次数/负重）或 duration_sec/distance_m（时长/距离）自表达形态。
 * 日历展示时与日记事件合并，历史运动日记仍走原日记接口。
 */
import { get, post, put, del } from "./request.js";

/** 按天查询健身记录 */
export function queryGymRecordsByDay(date, person = "") {
	const params = { dimension: "day", date };
	if (person) params.person = person;
	return get("/gym-records", params);
}

/** 按月查询健身记录 */
export function queryGymRecordsByMonth(month, person = "") {
	const params = { dimension: "month", month };
	if (person) params.person = person;
	return get("/gym-records", params);
}

/**
 * 新增健身记录；后端会自动补齐动作库并同步绑定用户。
 * sets 为组明细数组：如 [{reps:10, weight_kg:60}, ...] 或 [{duration_sec:60}, ...]。
 */
export function createGymRecord({ date, person, action, sets, note }) {
	return post("/gym-records", {
		date,
		person: person || "",
		action_name: action,
		sets: sets || [],
		note: note || "",
	});
}

/** 修改健身记录；未传字段保持原值，传 sets 即整组替换 */
export function updateGymRecord(id, { date, person, action, sets, note }) {
	return put("/gym-records/" + id, {
		date,
		person: person || "",
		action_name: action,
		sets: sets || [],
		note: note || "",
	});
}

/** 删除健身记录 */
export function deleteGymRecord(id) {
	return del("/gym-records/" + id);
}
