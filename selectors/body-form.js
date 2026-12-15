/**
 * 身体数据表单选择器（纯函数）。
 *
 * - 空表单 / 编辑回填（字段定义来自 constants/body-metrics.js）；
 * - 校验并生成接口载荷（空字符串 → null，边界与后端一致）；
 * - BMI 估算预览。
 */
import { BODY_FORM_FIELDS } from "@/constants/body-metrics.js";

/** 空表单：只包含可录入字段 */
export function createEmptyBodyMetricForm(todayKey = "") {
	const values = { date: todayKey, note: "" };
	BODY_FORM_FIELDS.forEach((field) => {
		values[field.key] = "";
	});
	return values;
}

/** 由已有记录回填表单；record 为空时返回空表单 */
export function buildBodyMetricFormValues(record, todayKey = "") {
	const values = createEmptyBodyMetricForm(todayKey);
	if (!record) return values;
	values.date = record.date || todayKey;
	values.note = record.note || "";
	BODY_FORM_FIELDS.forEach((field) => {
		const value = record[field.key];
		values[field.key] = value == null ? "" : String(value);
	});
	return values;
}

/**
 * 把表单解析为接口载荷：空字符串 → null（后端据此清空或视为未测）。
 * @returns {{payload: object} | {error: string}}
 */
export function buildBodyMetricPayload(form = {}) {
	const payload = {
		date: form.date,
		note: String(form.note || "").trim(),
	};
	let filled = 0;
	for (const field of BODY_FORM_FIELDS) {
		const raw = String(form[field.key] ?? "").trim();
		if (raw === "") {
			payload[field.key] = null;
			continue;
		}
		const value = Number(raw);
		if (!Number.isFinite(value)) {
			return { error: `${field.label}请输入数字` };
		}
		if (field.integer && !Number.isInteger(value)) {
			return { error: `${field.label}请输入整数` };
		}
		if (value < field.min || value > field.max) {
			const unit = field.unit === "等级" ? "" : field.unit;
			return {
				error: `${field.label}需在 ${field.min}–${field.max}${unit} 之间`,
			};
		}
		payload[field.key] = value;
		filled += 1;
	}
	if (!filled) {
		return { error: "至少填写一项指标" };
	}
	return { payload };
}

/** 按当前体重与身高估算 BMI（保留 1 位小数）；缺失或非法时返回空串 */
export function buildBmiPreview(form = {}) {
	const weight = Number(form.weight_kg);
	const height = Number(form.height_cm);
	if (
		!Number.isFinite(weight) ||
		!Number.isFinite(height) ||
		weight <= 0 ||
		height <= 0
	) {
		return "";
	}
	const bmi = weight / Math.pow(height / 100, 2);
	return bmi.toFixed(1);
}
