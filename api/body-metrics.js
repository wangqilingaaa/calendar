/**
 * 身体测量记录相关 API
 *
 * 一次测量一条记录，各指标可空；身体数据仅本人可见，不参与绑定同步。
 * 返回体附带派生字段 bmi（体重 + 身高，缺省身高时后端回溯最近一次）。
 */
import { get, post, put, del } from "./request.js";

/** 按日期区间查询身体测量记录（start/end 均为 yyyy-mm-dd，闭区间） */
export function queryBodyMetricsByRange(startDate, endDate) {
	return get("/body-metrics", {
		dimension: "range",
		start_date: startDate,
		end_date: endDate,
	});
}

/** 查询最近一条身体测量记录；没有记录时返回 null */
export function getLatestBodyMetric() {
	return get("/body-metrics/latest");
}

/** 新增身体测量记录 */
export function createBodyMetric(payload) {
	return post("/body-metrics", payload);
}

/** 修改身体测量记录；未传字段保持原值，显式传 null 清空该指标 */
export function updateBodyMetric(id, payload) {
	return put("/body-metrics/" + id, payload);
}

/** 删除身体测量记录 */
export function deleteBodyMetric(id) {
	return del("/body-metrics/" + id);
}
