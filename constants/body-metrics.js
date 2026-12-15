/**
 * 身体指标定义（唯一来源）。
 *
 * - min/max 与后端校验区间保持一致；
 * - formable: false 表示只读指标（如 BMI），不出现在录入表单，但可用于趋势/展示；
 * - trend: true 表示可作为趋势图指标，color 为趋势线/选中态配色。
 */

export const BODY_METRICS = Object.freeze([
	{
		key: "weight_kg", label: "体重", unit: "kg", placeholder: "如 70.5",
		min: 20, max: 300, trend: true, color: "#FF6B6B",
	},
	{
		key: "body_fat_pct", label: "体脂率", unit: "%", placeholder: "如 20",
		min: 1, max: 75, trend: true, color: "#FF9800",
	},
	{
		key: "bmi", label: "BMI", unit: "", formable: false,
		trend: true, color: "#4A90D9",
	},
	{
		key: "muscle_mass_kg", label: "肌肉量", unit: "kg", placeholder: "如 30.2",
		min: 1, max: 150,
	},
	{
		key: "water_pct", label: "水分率", unit: "%", placeholder: "如 55",
		min: 10, max: 80,
	},
	{
		key: "visceral_fat_level", label: "内脏脂肪", unit: "等级", placeholder: "如 8",
		min: 1, max: 60,
	},
	{
		key: "bmr_kcal", label: "基础代谢", unit: "kcal", placeholder: "如 1550",
		min: 500, max: 5000, integer: true,
	},
	{
		key: "height_cm", label: "身高", unit: "cm", placeholder: "如 175",
		min: 50, max: 250,
	},
	{
		key: "chest_cm", label: "胸围", unit: "cm", placeholder: "如 95",
		min: 50, max: 200, trend: true, color: "#E85D75",
	},
	{
		key: "waist_cm", label: "腰围", unit: "cm", placeholder: "如 80",
		min: 30, max: 200, trend: true, color: "#4CAF50",
	},
	{
		key: "hip_cm", label: "臀围", unit: "cm", placeholder: "如 92",
		min: 50, max: 200, trend: true, color: "#9C27B0",
	},
	{
		key: "arm_cm", label: "臂围", unit: "cm", placeholder: "如 32",
		min: 15, max: 80, trend: true, color: "#00ACC1",
	},
	{
		key: "thigh_cm", label: "大腿围", unit: "cm", placeholder: "如 55",
		min: 20, max: 100, trend: true, color: "#8D6E63",
	},
	{
		key: "calf_cm", label: "小腿围", unit: "cm", placeholder: "如 36",
		min: 15, max: 80, trend: true, color: "#607D8B",
	},
]);

/** 录入表单字段（排除只读指标） */
export const BODY_FORM_FIELDS = Object.freeze(
	BODY_METRICS.filter((metric) => metric.formable !== false),
);

/** 趋势图可选指标 */
export const BODY_TREND_METRICS = Object.freeze(
	BODY_METRICS.filter((metric) => metric.trend).map(
		({ key, label, unit, color }) => ({ key, label, unit, color }),
	),
);
