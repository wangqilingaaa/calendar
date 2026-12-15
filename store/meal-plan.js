/**
 * 周餐计划状态与写操作（store）。
 *
 * 集中管理：
 * - 按周计划数据（plan / materials / planId / weekOffset / loading）；
 * - 服务端详情归一化（selectors/meal-plan.js）与切周竞态守卫；
 * - 菜品 / 原材料的增删改与乐观更新回滚；互斥锁用 pending 集合记录，
 *   不再把 _busy 之类的 UI 字段挂到领域对象上。
 */
import { reactive, ref } from "vue";
import {
	getMealPlan,
	createMealPlan,
	copyLastWeekPlan,
	addMealPlanItem,
	updateMealPlanItem,
	deleteMealPlanItem,
	addMealPlanMaterial,
	updateMealPlanMaterial,
	deleteMealPlanMaterial,
} from "@/api/meal-plan.js";
import { MEALS } from "@/constants/meals.js";
import { formatDateKey, mondayOf } from "@/utils/date.js";
import {
	emptyPlan,
	normalizeMealDetail,
	toDish,
	toMaterial,
} from "@/selectors/meal-plan.js";

/** offset（0 = 本周）→ 该周周一的日期键（API 的 week_start_date） */
export function weekKeyOf(offset = 0, now = new Date()) {
	return formatDateKey(mondayOf(offset, now));
}

/**
 * 创建一份周餐计划 store（页面 setup 中调用；随页面实例销毁重置）。
 */
export function createMealPlanStore() {
	// 周计划数据来自服务端，初始为空，进入页面后异步加载
	const plan = reactive(emptyPlan(MEALS));
	// 当前周的原材料清单（随周计划一起从服务端加载）
	const materials = reactive([]);
	const weekOffset = ref(0);
	// 当前周计划主键；0 = 该周尚未在服务端创建
	const planId = ref(0);
	const loading = ref(false);

	// 并发互斥：请求返回前忽略同一条目的再次点击，避免并发 PUT 乱序
	const pendingDishIds = new Set();
	const pendingMaterialIds = new Set();

	// 加载请求序号：切周后丢弃过期响应，避免旧数据覆盖新周
	let loadSeq = 0;

	// ensurePlanId 的并发合并缓存（按目标周缓存 promise，避免重复创建）
	let ensurePlanPromise = null;
	let ensurePlanTarget = "";

	function currentWeekKey() {
		return weekKeyOf(weekOffset.value);
	}

	function applyDetail(detail) {
		const normalized = normalizeMealDetail(detail, materials, MEALS);
		planId.value = normalized.planId;
		for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
			MEALS.forEach((meal) => {
				plan[dayIndex][meal.id] = normalized.plan[dayIndex][meal.id];
			});
		}
		if (normalized.replaceMaterials) {
			materials.splice(0, materials.length, ...normalized.materials);
		}
	}

	/**
	 * 从服务端加载目标周。
	 * @returns {Promise<boolean>} 本次请求是否仍是当前有效请求（调用方据此定位滚动/选中天）
	 */
	async function loadWeek(offset) {
		const seq = ++loadSeq;
		loading.value = true;
		const target = weekKeyOf(offset);
		try {
			const detail = await getMealPlan(target);
			// 期间用户又切了周：丢弃过期结果，避免旧数据覆盖新周
			if (seq !== loadSeq || weekOffset.value !== offset) return false;
			applyDetail(detail);
			loading.value = false;
			return true;
		} catch (_) {
			// 加载失败：清掉旧周主键，避免后续添加落错周（错误已由请求层 toast）
			if (seq !== loadSeq || weekOffset.value !== offset) return false;
			planId.value = 0;
			loading.value = false;
			return true;
		}
	}

	/**
	 * 确保当前周主表已创建，返回其 id（0 = 失败）。
	 * promise 与 planId 均绑定目标周，避免切周后把旧周主键写进 planId 导致后续添加落错周。
	 */
	function ensurePlanId(target) {
		if (planId.value) return Promise.resolve(planId.value);
		if (ensurePlanPromise && ensurePlanTarget === target) {
			return ensurePlanPromise;
		}

		ensurePlanTarget = target;
		const pending = (async () => {
			try {
				const created = await createMealPlan(target);
				// 请求期间用户切了周：不覆写 planId（服务端已创建，切回该周即可见）
				if (currentWeekKey() !== target) return 0;
				planId.value = created.id;
				return created.id;
			} catch (_) {
				// 创建失败（可能已存在）：回查一次拿主键
				try {
					const detail = await getMealPlan(target);
					if (currentWeekKey() !== target) return 0;
					planId.value = detail.exists ? detail.id : 0;
				} catch (_) {
					planId.value = 0;
				}
				return planId.value;
			}
		})();

		ensurePlanPromise = pending;
		// 仅当缓存仍是本请求时清理，避免多周并发添加时旧请求误清新请求的共享引用
		const cleanup = () => {
			if (ensurePlanPromise === pending) {
				ensurePlanPromise = null;
				ensurePlanTarget = "";
			}
		};
		pending.then(cleanup, cleanup);
		return pending;
	}

	/* ============ 菜品 ============ */

	/** 打卡翻转（卡片 / 弹窗共用）：乐观更新，失败回滚 */
	function toggleDish(dayIndex, mealId, dishIndex) {
		const dish = plan[dayIndex] && plan[dayIndex][mealId]
			? plan[dayIndex][mealId][dishIndex]
			: null;
		if (!dish || !dish.id || pendingDishIds.has(dish.id)) return;
		const next = !dish.done;
		dish.done = next;
		pendingDishIds.add(dish.id);
		return updateMealPlanItem(dish.id, { done: next }).then(
			() => {
				pendingDishIds.delete(dish.id);
			},
			() => {
				pendingDishIds.delete(dish.id);
				dish.done = !next;
			},
		);
	}

	/** 删除单个菜品：成功后按 id 定位移除 */
	function removeDish(dayIndex, mealId, index) {
		const list = plan[dayIndex] && plan[dayIndex][mealId];
		const dish = list ? list[index] : null;
		if (!dish || !dish.id) return;
		return deleteMealPlanItem(dish.id).then(
			() => {
				const foundIndex = list.findIndex((item) => item.id === dish.id);
				if (foundIndex >= 0) list.splice(foundIndex, 1);
			},
			() => {},
		);
	}

	/** 清空某天某餐全部菜品（逐个删除；部分失败时仅移除已确认删除的项，失败项保留可重试） */
	async function clearDishes(dayIndex, mealId) {
		const list = plan[dayIndex] && plan[dayIndex][mealId];
		if (!list) return;
		const ids = list.map((item) => item.id).filter(Boolean);
		if (!ids.length) return;

		const results = await Promise.all(
			ids.map((id) =>
				deleteMealPlanItem(id).then(
					() => ({ id, ok: true }),
					() => ({ id, ok: false }),
				),
			),
		);
		const failed = new Set();
		results.forEach((result) => {
			if (!result.ok) failed.add(result.id);
		});
		for (let i = list.length - 1; i >= 0; i--) {
			if (list[i].id && !failed.has(list[i].id)) {
				list.splice(i, 1);
			}
		}
	}

	/** 添加菜品 */
	async function addDish(dayIndex, mealId, name) {
		// 加载中/尚未定位到周时拒绝添加，避免数据落错周
		if (loading.value) return;
		const requestOffset = weekOffset.value;
		const target = weekKeyOf(requestOffset);
		const id = await ensurePlanId(target);
		if (!id || weekOffset.value !== requestOffset) return;

		try {
			const item = await addMealPlanItem(id, { dayIndex, mealId, name });
			// 请求期间用户切了周：菜已写入服务端旧周，仅不更新当前 UI
			if (weekOffset.value !== requestOffset) return;
			plan[dayIndex][mealId].push(toDish(item));
		} catch (_) {
			/* 错误已由请求层 toast */
		}
	}

	/* ============ 原材料 ============ */

	/** 勾选购买：乐观更新，失败回滚 */
	function toggleMaterial(index) {
		const material = materials[index];
		if (!material || !material.id || pendingMaterialIds.has(material.id)) return;
		const next = !material.purchased;
		material.purchased = next;
		pendingMaterialIds.add(material.id);
		return updateMealPlanMaterial(material.id, { purchased: next }).then(
			() => {
				pendingMaterialIds.delete(material.id);
			},
			() => {
				pendingMaterialIds.delete(material.id);
				material.purchased = !next;
			},
		);
	}

	/** 添加原材料 */
	async function addMaterial(name) {
		const trimmed = (name || "").trim();
		if (!trimmed || loading.value) return;
		const requestOffset = weekOffset.value;
		const target = weekKeyOf(requestOffset);
		const id = await ensurePlanId(target);
		if (!id || weekOffset.value !== requestOffset) return;

		try {
			const item = await addMealPlanMaterial(id, { name: trimmed });
			// 请求期间切了周：材料已写入服务端旧周，仅不更新当前 UI
			if (weekOffset.value !== requestOffset) return;
			materials.push(toMaterial(item));
		} catch (_) {
			/* 错误已由请求层 toast */
		}
	}

	/** 删除单个原材料：成功后按 id 重新定位，避免索引错位误删 */
	function removeMaterial(index) {
		const material = materials[index];
		if (!material || !material.id) return;
		const requestOffset = weekOffset.value;
		return deleteMealPlanMaterial(material.id).then(
			() => {
				// 切周后不操作新周列表
				if (weekOffset.value !== requestOffset) return;
				const foundIndex = materials.findIndex(
					(item) => item.id === material.id,
				);
				if (foundIndex >= 0) materials.splice(foundIndex, 1);
			},
			() => {},
		);
	}

	/** 清空已购原材料（逐个删除；部分失败时仅移除已确认删除的项） */
	async function clearPurchasedMaterials() {
		const targets = materials.filter((item) => item.purchased && item.id);
		if (!targets.length) return;
		const requestOffset = weekOffset.value;
		const results = await Promise.all(
			targets.map((item) =>
				deleteMealPlanMaterial(item.id).then(
					() => ({ id: item.id, ok: true }),
					() => ({ id: item.id, ok: false }),
				),
			),
		);
		if (weekOffset.value !== requestOffset) return;
		const failed = new Set();
		results.forEach((result) => {
			if (!result.ok) failed.add(result.id);
		});
		for (let i = materials.length - 1; i >= 0; i--) {
			const id = materials[i].id;
			if (materials[i].purchased && id && !failed.has(id)) {
				materials.splice(i, 1);
			}
		}
	}

	/* ============ 复制上周 ============ */

	/**
	 * 复制上周计划到当前周（后端返回目标周完整数据）。
	 * 请求期间切周则不应用结果，避免旧周数据覆盖当前周。
	 * @returns {Promise<{ok: boolean}>}
	 */
	async function copyLastWeek() {
		const requestOffset = weekOffset.value;
		const target = weekKeyOf(requestOffset);
		try {
			const detail = await copyLastWeekPlan(target);
			if (weekOffset.value !== requestOffset) return { ok: false };
			applyDetail(detail);
			return { ok: true };
		} catch (_) {
			/* 错误已由请求层 toast */
			return { ok: false };
		}
	}

	return {
		plan,
		materials,
		weekOffset,
		planId,
		loading,
		loadWeek,
		toggleDish,
		removeDish,
		clearDishes,
		addDish,
		toggleMaterial,
		addMaterial,
		removeMaterial,
		clearPurchasedMaterials,
		copyLastWeek,
	};
}
