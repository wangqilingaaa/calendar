/**
 * 周餐计划选择器（纯函数）。
 *
 * 负责服务端周计划详情的归一化、周视图展示数据与进度统计；
 * 不发起请求，供 store/meal-plan.js 与页面共用，可在 Node 中直接单测。
 */
import { MEALS, WEEKDAY_LABELS, WEEKDAY_SHORT } from "@/constants/meals.js";
import { formatDateKey, formatMonthDay, mondayOf } from "@/utils/date.js";

/** 7 天 × 各餐次空计划 */
export function emptyPlan(meals = MEALS) {
	const plan = [];
	for (let day = 0; day < 7; day++) {
		plan.push({});
		meals.forEach((meal) => {
			plan[day][meal.id] = [];
		});
	}
	return plan;
}

/** 后端条目 → 页面菜品（兼容接口大写 ID/dish_name 与小写 id/name） */
export function toDish(item) {
	return {
		id: item.id != null ? item.id : item.ID,
		name: item.name != null ? item.name : item.dish_name,
		done: !!item.done,
	};
}

/** 后端条目 → 页面原材料（兼容接口大写 ID 与小写 id） */
export function toMaterial(item) {
	return {
		id: item.id != null ? item.id : item.ID,
		name: item.name,
		purchased: !!item.purchased,
	};
}

/**
 * 归一化服务端周计划详情。
 * - detail 非法（非 7 天数组）→ 空计划 / planId 0，并清空原材料（与历史行为一致）；
 * - detail 合法但未返回 materials 字段 → 保留现有原材料（replaceMaterials=false）；
 * - 菜品 / 原材料统一归一化为页面模型。
 *
 * @returns {{planId: number, plan: Array<Object>, materials: Array, replaceMaterials: boolean}}
 */
export function normalizeMealDetail(detail, existingMaterials = [], meals = MEALS) {
	if (!detail || !Array.isArray(detail.plan) || detail.plan.length !== 7) {
		return {
			planId: 0,
			plan: emptyPlan(meals),
			materials: [],
			replaceMaterials: true,
		};
	}

	const plan = [];
	for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
		const day = detail.plan[dayIndex] || {};
		const dayPlan = {};
		meals.forEach((meal) => {
			dayPlan[meal.id] = (day[meal.id] || []).map(toDish);
		});
		plan.push(dayPlan);
	}

	const hasMaterials = Array.isArray(detail.materials);
	return {
		planId: detail.exists ? detail.id : 0,
		plan,
		materials: hasMaterials
			? detail.materials.map(toMaterial)
			: existingMaterials,
		replaceMaterials: hasMaterials,
	};
}

/** 某周范围文案：「12月14日 – 12月20日」 */
export function buildWeekRangeText(offset = 0, now = new Date()) {
	const monday = mondayOf(offset, now);
	const sunday = new Date(monday);
	sunday.setDate(monday.getDate() + 6);
	return `${formatMonthDay(monday)} – ${formatMonthDay(sunday)}`;
}

/** 计划整体进度（菜品总数 / 已打卡数） */
export function countPlanProgress(plan = [], meals = MEALS) {
	let done = 0;
	let total = 0;
	(plan || []).forEach((day) => {
		meals.forEach((meal) => {
			(day[meal.id] || []).forEach((dish) => {
				total += 1;
				if (dish.done) done += 1;
			});
		});
	});
	return { done, total };
}

/** 原材料采购进度 */
export function countMaterials(materials = []) {
	let purchased = 0;
	(materials || []).forEach((material) => {
		if (material.purchased) purchased += 1;
	});
	return { purchased, unpurchased: materials.length - purchased };
}

/**
 * 构造周条与天卡片展示数据。
 * @returns {Array<{label, shortLabel, dayNum, dateText, isToday, done, total, dots, filledMeals}>}
 */
export function buildWeekDays(plan = [], offset = 0, now = new Date(), meals = MEALS) {
	const monday = mondayOf(offset, now);
	const todayKeyStr = formatDateKey(now);
	const list = [];

	for (let i = 0; i < 7; i++) {
		const date = new Date(monday);
		date.setDate(monday.getDate() + i);
		let done = 0;
		let total = 0;
		const dots = [];
		const filledMeals = [];

		meals.forEach((meal) => {
			const dishes = (plan[i] && plan[i][meal.id]) || [];
			const count = dishes.length;
			let mealDone = 0;
			dishes.forEach((dish) => {
				total += 1;
				if (dish.done) {
					done += 1;
					mealDone += 1;
				}
			});
			// 小点：有菜 = 主题色，全部吃完 = 绿色，无菜 = 灰
			if (!count) dots.push("");
			else if (mealDone === count) dots.push("done");
			else dots.push("on");
			if (count) filledMeals.push(meal);
		});

		list.push({
			label: WEEKDAY_LABELS[i],
			shortLabel: WEEKDAY_SHORT[i],
			dayNum: date.getDate(),
			dateText: `${date.getMonth() + 1}/${date.getDate()}`,
			isToday: formatDateKey(date) === todayKeyStr,
			done,
			total,
			dots,
			filledMeals,
		});
	}

	return list;
}
