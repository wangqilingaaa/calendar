/**
 * 日记相关 API
 */
import { get, post, del, put } from "./request.js";

/** 创建日记 */
export function createDiary({ date, person, event, eventRemark, attachments }) {
	return post("/diary", {
		date,
		person: person || "",
		event,
		event_remark: eventRemark || "",
		attachments: attachments || [],
	});
}

/** 修改日记（未传字段保持原值） */
export function updateDiary(id, data) {
	return put("/diary/" + id, data);
}

/** 按天查询 */
export function queryDiaryByDay(date) {
	return get("/diary", { dimension: "day", date, page: 1, page_size: 50 });
}

/** 按月查询 */
export function queryDiaryByMonth(month) {
	return get("/diary", { dimension: "month", month, page: 1, page_size: 200 });
}

/** 删除单条 */
export function deleteDiary(id) {
	return del("/diary/" + id);
}

export function putDiaryStatus(param) {
	return put("/diary/status", param);
}
