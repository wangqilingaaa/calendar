<template>
	<view class="meal-week" :class="[pageThemeClass, { 'theme-dark': isDark }]">
		<!-- ====== 顶部栏 ====== -->
		<page-header title="本周餐计划" right-icon="eat" :right-badge="unpurchasedCount" @back="goBack"
			@right-tap="openMaterials" />

		<!-- ====== 周切换 + 7 天周条 ====== -->
		<view class="weekbar">
			<view class="weekbar-head">
				<text class="week-arrow" @tap="prevWeek">‹</text>
				<text class="week-range">{{ rangeText }}</text>
				<text class="week-arrow" @tap="nextWeek">›</text>
			</view>
			<view class="week-strip">
				<view v-for="(wd, di) in weekDays" :key="di" class="day-pill"
					:class="{ 'day-pill--today': wd.isToday, 'day-pill--selected': di === selectedDay }"
					@tap="selectDay(di)">
					<text class="pill-wd">{{ wd.shortLabel }}</text>
					<text class="pill-num">{{ wd.dayNum }}</text>
					<view class="pill-dots">
						<view v-for="(dot, mi) in wd.dots" :key="mi" class="pill-dot"
							:class="{ 'pill-dot--on': dot === 'on', 'pill-dot--done': dot === 'done' }"></view>
					</view>
				</view>
			</view>
		</view>

		<view v-if="loading" class="loading-tip">加载中…</view>

		<!-- ====== 按天列表：今天用渐变大卡，其余压成紧凑卡 ====== -->
		<scroll-view class="day-list" scroll-y :scroll-into-view="scrollTarget"
			:scroll-with-animation="scrollAnimated">
			<view class="day-list-inner">
				<view v-for="(wd, di) in weekDays" :key="di" :id="'day-' + di">

					<!-- 今日大卡 -->
					<view v-if="wd.isToday" class="today-card">
						<view class="today-head">
							<view class="today-head-left">
								<text class="today-kicker">TODAY · 今天</text>
								<text class="today-title">{{ wd.label }} {{ wd.dateText }}</text>
							</view>
							<view class="ring" :style="ringStyle(wd)">
								<text class="ring-text">{{ wd.done }}/{{ wd.total }}</text>
							</view>
						</view>

						<view v-for="meal in meals" :key="meal.id" class="meal-row" :class="'m-' + meal.id"
							@tap="openModal(di, meal.id)">
							<view class="meal-key">
								<view class="meal-ico">
									<app-icon :name="meal.icon" :size="32" :color="meal.color" />
								</view>
								<text class="meal-name">{{ meal.name }}</text>
							</view>
							<view class="dishes">
								<template v-if="plan[di][meal.id].length">
									<view v-for="(dish, i) in plan[di][meal.id]" :key="i" class="dish"
										:class="{ 'dish--done': dish.done }"
										@tap.stop="toggleDish(di, meal.id, i)">
										<view class="dish-check" :class="{ 'dish-check--done': dish.done }">
											<app-icon v-if="dish.done" name="check" :size="18" color="#fff" />
										</view>
										<text class="dish-text">{{ dish.name }}</text>
									</view>
									<text class="dish-add">+ 添加</text>
								</template>
								<text v-else class="dish-empty">还没安排，点这里添加</text>
							</view>
						</view>
					</view>

					<!-- 其他日：紧凑卡，只列出有菜的餐次 -->
					<view v-else class="day-card">
						<view class="day-card-head">
							<view class="day-card-left">
								<text class="day-card-name">{{ wd.label }}</text>
								<text class="day-card-date">{{ wd.dateText }}</text>
							</view>
							<text class="day-card-progress" v-if="wd.total">已吃 {{ wd.done }}/{{ wd.total }}</text>
						</view>

						<view v-if="wd.filledMeals.length" class="mini-meals">
							<view v-for="meal in wd.filledMeals" :key="meal.id" class="mini-row"
								@tap="openModal(di, meal.id)">
								<view class="mini-dot" :style="{ background: meal.color }"></view>
								<text class="mini-name">{{ meal.name }}</text>
								<view class="mini-dishes">
									<view v-for="(dish, i) in plan[di][meal.id]" :key="i" class="mini-dish"
										:class="{ 'mini-dish--done': dish.done }"
										@tap.stop="toggleDish(di, meal.id, i)">
										{{ dish.name }}
									</view>
								</view>
							</view>
						</view>
						<view v-else class="mini-empty-row">
							<view class="mini-dot mini-dot--muted"></view>
							<text class="mini-name">全天</text>
							<text class="mini-empty">还没安排</text>
						</view>

						<view class="day-card-foot" @tap="pickMeal(di)">
							<text class="foot-plus">+</text>
							<text class="foot-text">添加菜品</text>
						</view>
					</view>

				</view>
			</view>
		</scroll-view>

		<!-- ====== 底部悬浮操作条 ====== -->
		<view class="bottom-wrap">
			<view class="bottom-bar">
				<view class="progress">
					<text class="progress-num">{{ doneCount }}</text>
					<text class="progress-total">/ {{ totalCount }} 道已打卡</text>
				</view>
				<view class="bar-btns">
					<view class="btn-ghost" @tap="openMaterials">
						<app-icon name="check" :size="30" :color="isDark ? '#b3a8f0' : '#8479d2'" />
						<text class="btn-ghost-text">采购</text>
					</view>
					<view class="btn-primary" @tap="copyLastWeek">
						<app-icon name="meal" :size="30" color="#fff" />
						<text class="btn-primary-text">复制上周</text>
					</view>
				</view>
			</view>
		</view>

		<!-- ====== 菜单管理弹窗 ====== -->
		<meal-detail-modal :visible="modal.open" :weekday-label="modalWeekday" :date-text="modalDate"
			:meal-name="modalMealName" :dishes="currentDishes" @close="closeModal" @toggle="onToggle" @remove="onRemove"
			@add="onAdd" @clear="onClear" />

		<!-- ====== 采购清单抽屉 ====== -->
		<materials-sheet :visible="materialsOpen" :range-text="rangeText" :materials="materials"
			:purchased-count="purchasedCount" @close="closeMaterials" @toggle="toggleMaterial"
			@remove="removeMaterial" @add="addMaterial" @clear-purchased="clearPurchased" />
	</view>
</template>

<script setup>
import { ref, reactive, computed, watch } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { getTheme } from "@/store/theme.js";
import { getCurrentProfileThemeClass } from "@/store/profile-theme.js";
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
import AppIcon from "@/components/app-icon/index.vue";
import PageHeader from "@/components/page-header/index.vue";
import MealDetailModal from "@/components/meal-detail-modal/index.vue";
import MaterialsSheet from "@/components/materials-sheet/index.vue";

const WEEKDAY_LABELS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const WEEKDAY_SHORT = ["一", "二", "三", "四", "五", "六", "日"];
const MEALS = [
	{ id: "breakfast", name: "早餐", icon: "breakfast", color: "#f5a623" },
	{ id: "lunch", name: "午餐", icon: "lunch", color: "#ff7a45" },
	{ id: "dinner", name: "晚餐", icon: "dinner", color: "#7c6ce0" },
	{ id: "snack", name: "加餐", icon: "snack", color: "#34c38f" },
];

function emptyPlan() {
	const p = [];
	for (let d = 0; d < 7; d++) {
		p.push({});
		MEALS.forEach((m) => {
			p[d][m.id] = [];
		});
	}
	return p;
}

// 今天是本周第几天（周一 = 0，周日 = 6）
function todayIndex() {
	const dow = new Date().getDay();
	return dow === 0 ? 6 : dow - 1;
}

// 偏移 offset 周的周一（0 = 本周）
function mondayOf(offset) {
	const now = new Date();
	const dow = now.getDay() === 0 ? 7 : now.getDay();
	const monday = new Date(now);
	monday.setDate(now.getDate() - dow + 1 + offset * 7);
	return monday;
}

// Date → yyyy-mm-dd（API 的 week_start_date 格式）
function formatDate(d) {
	const p = (n) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// 后端条目 → 页面菜品（兼容添加接口的大写字段 ID/dish_name 与查询接口的小写字段 id/name）
function toDish(item) {
	return {
		id: item.id != null ? item.id : item.ID,
		name: item.name != null ? item.name : item.dish_name,
		done: !!item.done,
	};
}

// 后端条目 → 页面原材料（兼容添加接口的大写字段 ID 与查询接口的小写字段 id）
function toMaterial(item) {
	return {
		id: item.id != null ? item.id : item.ID,
		name: item.name,
		purchased: !!item.purchased,
	};
}

const isDark = ref(getTheme() === "dark");
const pageThemeClass = ref(getCurrentProfileThemeClass());
const meals = MEALS;
// 周计划数据来自服务端，初始为空，进入页面后异步加载
const plan = reactive(emptyPlan());
const weekOffset = ref(0);
// 当前周计划主键；0 = 该周尚未在服务端创建
const planId = ref(0);
const loading = ref(false);
const modal = reactive({ open: false, dayIndex: 0, mealId: "" });
// 本周原材料清单（随周计划一起从服务端加载）
const materials = reactive([]);
// 采购清单抽屉开关
const materialsOpen = ref(false);
// 周条当前选中的天（默认今天；非本周时为 0）
const selectedDay = ref(todayIndex());
// scroll-view 滚动目标（进入页面定位今天 / 周条点选某天时跳转）
const scrollTarget = ref("");
// scroll-into-view 是否带动画：初始定位不要动画（避免一进页面看到滚动过程）
const scrollAnimated = ref(false);

// 周菜单页从其他页面切回时，同步刷新性别主题与明暗模式。
onShow(() => {
	isDark.value = getTheme() === "dark";
	pageThemeClass.value = getCurrentProfileThemeClass();
});

/* 状态栏 / 胶囊适配已统一由 components/page-header 承担 */

const rangeText = computed(() => {
	const monday = mondayOf(weekOffset.value);
	const sunday = new Date(monday);
	sunday.setDate(monday.getDate() + 6);
	const formatRangeDate = (date) =>
		`${date.getMonth() + 1}月${date.getDate()}日`;
	return `${formatRangeDate(monday)} – ${formatRangeDate(sunday)}`;
});

// 每天：标签 + 日期 + 是否今天 + 当天打卡汇总 + 周条小点 + 有菜的餐次
const weekDays = computed(() => {
	const monday = mondayOf(weekOffset.value);
	const todayKey = new Date().toDateString();
	const list = [];

	for (let i = 0; i < 7; i++) {
		const date = new Date(monday);
		date.setDate(monday.getDate() + i);
		let done = 0;
		let total = 0;
		const dots = [];
		const filledMeals = [];

		MEALS.forEach((meal) => {
			const dishes = plan[i][meal.id];
			const count = dishes.length;
			let mealDone = 0;
			dishes.forEach((dish) => {
				total++;
				if (dish.done) {
					done++;
					mealDone++;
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
			isToday: date.toDateString() === todayKey,
			done,
			total,
			dots,
			filledMeals,
		});
	}

	return list;
});

const doneCount = computed(() => {
	let count = 0;
	plan.forEach((day) => {
		MEALS.forEach((meal) => {
			day[meal.id].forEach((dish) => {
				if (dish.done) count++;
			});
		});
	});
	return count;
});

const totalCount = computed(() => {
	let count = 0;
	plan.forEach((day) => {
		MEALS.forEach((meal) => {
			count += day[meal.id].length;
		});
	});
	return count;
});

const purchasedCount = computed(() => {
	let count = 0;
	materials.forEach((material) => {
		if (material.purchased) count++;
	});
	return count;
});

// 顶部采购按钮角标：还没买的样数
const unpurchasedCount = computed(() => materials.length - purchasedCount.value);

// 今日完成度环（conic-gradient 不支持时退化为半透明白圆）
function ringStyle(wd) {
	const percent = wd.total ? Math.round((wd.done / wd.total) * 100) : 0;
	return {
		background: `conic-gradient(#fff 0 ${percent}%, rgba(255,255,255,0.28) 0 100%)`,
	};
}

// 弹窗数据：取当前打开的某天某餐的菜品数组（响应式引用）
const currentDishes = computed(() =>
	modal.open ? plan[modal.dayIndex][modal.mealId] : [],
);
const modalWeekday = computed(() =>
	modal.open ? weekDays.value[modal.dayIndex].label : "",
);
const modalDate = computed(() =>
	modal.open ? weekDays.value[modal.dayIndex].dateText : "",
);
const modalMealName = computed(() => {
	if (!modal.open) return "";
	const meal = meals.find((item) => item.id === modal.mealId);
	return meal ? meal.name : "";
});

// 将服务端周计划详情写入页面（归一化为 7 天 × 4 餐次菜品数组 + 原材料清单）
function applyDetail(detail) {
	if (!detail || !Array.isArray(detail.plan) || detail.plan.length !== 7) {
		planId.value = 0;
		MEALS.forEach((meal) => {
			for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
				plan[dayIndex][meal.id] = [];
			}
		});
		materials.splice(0);
		return;
	}

	planId.value = detail.exists ? detail.id : 0;
	MEALS.forEach((meal) => {
		for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
			const day = detail.plan[dayIndex] || {};
			plan[dayIndex][meal.id] = (day[meal.id] || []).map(toDish);
		}
	});

	// 仅在服务端返回了 materials 时替换，避免缺字段时误清空当前清单
	if (Array.isArray(detail.materials)) {
		materials.splice(
			0,
			materials.length,
			...detail.materials.map(toMaterial),
		);
	}
}

// 从服务端加载目标周（切周时自动触发）
async function loadWeek(offset) {
	loading.value = true;
	const target = formatDate(mondayOf(offset));
	try {
		const detail = await getMealPlan(target);
		// 期间用户又切了周：丢弃过期结果，避免旧数据覆盖新周
		if (weekOffset.value !== offset) return;
		applyDetail(detail);
	} catch (e) {
		// 加载失败：清掉旧周主键，避免后续添加落错周（错误已由请求层 toast）
		if (weekOffset.value === offset) planId.value = 0;
	} finally {
		if (weekOffset.value === offset) {
			loading.value = false;
			// 数据到位后卡片高度才稳定，此时再定位：本周滚到今天，其他周回到顶部
			const dayIndex = offset === 0 ? todayIndex() : 0;
			selectedDay.value = dayIndex;
			scrollToDay(dayIndex, false);
		}
	}
}

// 滚动到指定天：animate=false 用于进入页面/切周的初始定位（瞬间到位），
// animate=true 用于周条点选（带过渡）。scroll-into-view 需要目标元素已渲染，
// 所以先清空再在下一个 tick 赋值，保证连续跳同一张卡也能重新触发。
function scrollToDay(dayIndex, animate) {
	scrollAnimated.value = !!animate;
	scrollTarget.value = "";
	setTimeout(() => {
		scrollTarget.value = "day-" + dayIndex;
		// 定位完成后恢复动画开关，供后续周条点选使用
		if (!animate) {
			setTimeout(() => {
				scrollAnimated.value = true;
			}, 300);
		}
	}, 60);
}

// 切换周：拉取目标周数据（同时关闭弹窗，避免弹窗静默切到新周内容）
watch(weekOffset, () => {
	closeModal();
	loadWeek(weekOffset.value);
});

// 打卡翻转（卡片/弹窗共用）：乐观更新，失败回滚
// （卡片上 stop 阻止冒泡到餐次区块，避免误开弹窗）
// 用 _busy 互斥：请求返回前忽略再次点击，避免并发 PUT 乱序
// （不用 .finally：低版本基础库不支持，用 then/catch 双路清理）
function toggleDish(dayIndex, mealId, dishIndex) {
	const dish = plan[dayIndex][mealId][dishIndex];
	if (!dish || !dish.id || dish._busy) return;
	const next = !dish.done;
	dish.done = next;
	dish._busy = true;
	updateMealPlanItem(dish.id, { done: next }).then(
		() => {
			dish._busy = false;
		},
		() => {
			dish.done = !next;
			dish._busy = false;
		},
	);
}

// 打开菜单管理弹窗
function openModal(dayIndex, mealId) {
	modal.dayIndex = dayIndex;
	modal.mealId = mealId;
	modal.open = true;
}

function closeModal() {
	modal.open = false;
}

// 紧凑卡「添加菜品」：先选餐次再开弹窗
function pickMeal(dayIndex) {
	uni.showActionSheet({
		itemList: meals.map((meal) => meal.name),
		success: (res) => {
			const meal = meals[res.tapIndex];
			if (meal) openModal(dayIndex, meal.id);
		},
	});
}

// 周条点选某天：选中并滚动到对应卡片
function selectDay(dayIndex) {
	selectedDay.value = dayIndex;
	scrollToDay(dayIndex, true);
}

// 弹窗内操作回传（同步到服务端，成功后更新本地 plan）
function onToggle(index) {
	toggleDish(modal.dayIndex, modal.mealId, index);
}

function onRemove(index) {
	const list = plan[modal.dayIndex][modal.mealId];
	const dish = list[index];
	if (!dish || !dish.id) return;
	deleteMealPlanItem(dish.id).then(() => {
		list.splice(index, 1);
	});
}

// 确保当前周主表已创建，返回其 id（0 = 失败）；promise 与 planId 均绑定目标周，
// 避免切周后把旧周主键写进 planId 导致后续添加落错周
let ensurePlanPromise = null;
let ensurePlanTarget = "";

function ensurePlanId(target) {
	if (planId.value) return Promise.resolve(planId.value);
	if (ensurePlanPromise && ensurePlanTarget === target)
		return ensurePlanPromise;

	ensurePlanTarget = target;
	ensurePlanPromise = (async () => {
		try {
			const created = await createMealPlan(target);
			// 请求期间用户切了周：不覆写 planId（服务端已创建，切回该周即可见）
			if (formatDate(mondayOf(weekOffset.value)) !== target) return 0;
			planId.value = created.id;
			return created.id;
		} catch (e) {
			// 创建失败（可能已存在）：回查一次拿主键
			try {
				const detail = await getMealPlan(target);
				if (formatDate(mondayOf(weekOffset.value)) !== target) return 0;
				planId.value = detail.exists ? detail.id : 0;
			} catch (e2) {
				planId.value = 0;
			}
			return planId.value;
		}
	})();

	// 双路清理（不用 .finally：低版本基础库不支持）；仅当缓存仍是本请求时清理，
	// 避免多周并发添加时旧请求误清新请求的共享引用
	const pending = ensurePlanPromise;
	pending.then(
		() => {
			if (ensurePlanPromise === pending) {
				ensurePlanPromise = null;
				ensurePlanTarget = "";
			}
		},
		() => {
			if (ensurePlanPromise === pending) {
				ensurePlanPromise = null;
				ensurePlanTarget = "";
			}
		},
	);
	return pending;
}

async function onAdd(name) {
	// 加载中/尚未定位到周时拒绝添加，避免数据落错周
	if (loading.value) return;
	const targetOffset = weekOffset.value;
	const target = formatDate(mondayOf(targetOffset));
	const dayIndex = modal.dayIndex;
	const mealId = modal.mealId;
	const id = await ensurePlanId(target);
	if (!id || weekOffset.value !== targetOffset) return;

	try {
		const item = await addMealPlanItem(id, { dayIndex, mealId, name });
		// 请求期间用户切了周：菜已写入服务端旧周，仅不更新当前 UI
		if (weekOffset.value !== targetOffset) return;
		plan[dayIndex][mealId].push(toDish(item));
	} catch (e) {
		/* 错误已由请求层 toast */
	}
}

// 清空当前餐次全部菜品（逐个删除；部分失败时仅移除已确认删除的项，失败项保留可重试）
// （不用 Promise.allSettled：低版本基础库不支持，用 all + then/catch 双路）
async function onClear() {
	const list = plan[modal.dayIndex][modal.mealId];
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

// ===== 本周原材料（收纳在底部抽屉） =====

function openMaterials() {
	materialsOpen.value = true;
}

function closeMaterials() {
	materialsOpen.value = false;
}

// 勾选购买：乐观更新，失败回滚（_busy 互斥防并发 PUT 乱序）
function toggleMaterial(index) {
	const material = materials[index];
	if (!material || !material.id || material._busy) return;
	const next = !material.purchased;
	material.purchased = next;
	material._busy = true;
	updateMealPlanMaterial(material.id, { purchased: next }).then(
		() => {
			material._busy = false;
		},
		() => {
			material.purchased = !next;
			material._busy = false;
		},
	);
}

async function addMaterial(name) {
	const trimmed = (name || "").trim();
	if (!trimmed || loading.value) return;
	const targetOffset = weekOffset.value;
	const target = formatDate(mondayOf(targetOffset));
	const id = await ensurePlanId(target);
	if (!id || weekOffset.value !== targetOffset) return;

	try {
		const item = await addMealPlanMaterial(id, { name: trimmed });
		// 请求期间切了周：材料已写入服务端旧周，仅不更新当前 UI
		if (weekOffset.value !== targetOffset) return;
		materials.push(toMaterial(item));
	} catch (e) {
		/* 错误已由请求层 toast */
	}
}

function removeMaterial(index) {
	const material = materials[index];
	if (!material || !material.id) return;
	const targetOffset = weekOffset.value;
	deleteMealPlanMaterial(material.id).then(() => {
		// 切周后不操作新周列表；按 id 重新定位，避免索引错位误删
		if (weekOffset.value !== targetOffset) return;
		const foundIndex = materials.findIndex(
			(item) => item.id === material.id,
		);
		if (foundIndex >= 0) materials.splice(foundIndex, 1);
	});
}

// 清空已购：逐个删除已勾选的食材（部分失败时仅移除已确认删除的项）
function clearPurchased() {
	const targets = materials.filter((item) => item.purchased && item.id);
	if (!targets.length) return;

	uni.showModal({
		title: "清空已购",
		content: `将移除 ${targets.length} 样已购食材，是否继续？`,
		success: (res) => {
			if (!res.confirm) return;
			const targetOffset = weekOffset.value;
			Promise.all(
				targets.map((item) =>
					deleteMealPlanMaterial(item.id).then(
						() => ({ id: item.id, ok: true }),
						() => ({ id: item.id, ok: false }),
					),
				),
			).then((results) => {
				if (weekOffset.value !== targetOffset) return;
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
			});
		},
	});
}

// 复制上周：后端复制后返回目标周完整数据，直接刷新页面
// 1) 本周已有数据时先弹窗确认，避免误覆盖
// 2) 打卡状态由后端重置为 false（上周"已吃"不代表本周已吃）
// 3) 请求期间切周则不应用结果，避免旧周数据覆盖当前周
function copyLastWeek() {
	const targetOffset = weekOffset.value;
	const doCopy = async () => {
		try {
			const detail = await copyLastWeekPlan(
				formatDate(mondayOf(targetOffset)),
			);
			if (weekOffset.value !== targetOffset) return;
			applyDetail(detail);
			uni.showToast({ title: "已复制上周计划", icon: "success" });
		} catch (e) {
			/* 错误已由请求层 toast */
		}
	};

	if (totalCount.value > 0) {
		uni.showModal({
			title: "复制上周计划",
			content: "将覆盖本周已添加的菜品，是否继续？",
			success: (res) => {
				if (res.confirm) doCopy();
			},
		});
	} else {
		doCopy();
	}
}

function prevWeek() {
	weekOffset.value--;
}
function nextWeek() {
	weekOffset.value++;
}
function goBack() {
	uni.navigateBack();
}

// 进入页面加载本周计划（加载完成后自动定位到今天）
loadWeek(0);
</script>

<style lang="scss" scoped>
.meal-week {
	/* 页面内局部色板：浅色默认值，深色由 .theme-dark 覆盖 */
	--card: #ffffff;
	--text-1: #1a1a1a;
	--text-2: #6b6b76;
	--text-3: #a0a0ab;
	--line: #efecf6;
	--chip: #faf9fd;
	--chip-line: #ece8f7;
	--dash: #e0dcef;
	--ok: #1d9e75;
	--ok-soft: #eefaf5;
	--dot: #e2dff0;
	--strip: rgba(255, 255, 255, 0.72);
	/* 悬浮条会盖在卡片上，小程序不支持 backdrop-filter 毛玻璃，
	 * 只能靠提高不透明度避免底下的字透出来糊成一片 */
	--bar: rgba(255, 255, 255, 0.96);
	/* 次要按钮用透明底 + 描边，不铺灰块，保持页面通透 */
	--ghost: transparent;
	--ghost-line: rgba(147, 137, 222, 0.34);
	--ghost-text: #8479d2;
	--card-shadow: 0 16rpx 48rpx rgba(147, 137, 222, 0.1);
	--soft-shadow: 0 4rpx 20rpx rgba(147, 137, 222, 0.08);

	background: linear-gradient(180deg,
			var(--theme-page-top) 0%,
			var(--theme-page-mid) 360rpx,
			var(--theme-page-bottom) 100%);
	height: 100vh;
	box-sizing: border-box;
	/* 底部操作条绝对定位的参照容器 */
	position: relative;
	display: flex;
	flex-direction: column;
}

.meal-week.theme-dark {
	--card: #2a2733;
	--text-1: #ececf1;
	--text-2: #a9a6b8;
	--text-3: #77748a;
	--line: #38343f;
	--chip: #33303c;
	--chip-line: #3e3a48;
	--dash: #44404e;
	--ok-soft: rgba(29, 158, 117, 0.18);
	--dot: #3d3947;
	--strip: rgba(42, 39, 51, 0.82);
	--bar: rgba(38, 35, 46, 0.95);
	--ghost: transparent;
	--ghost-line: rgba(179, 168, 240, 0.38);
	--ghost-text: #b3a8f0;
	--card-shadow: 0 16rpx 48rpx rgba(0, 0, 0, 0.32);
	--soft-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.24);

	background: linear-gradient(180deg,
			var(--theme-page-top-dark) 0%,
			var(--theme-page-mid-dark) 360rpx,
			var(--theme-page-bottom-dark) 100%);
}

/* ====== 顶部栏 ====== */
/* 页面头部已统一由 components/page-header 承担 */

/* ====== 周条 ====== */
.weekbar {
	padding: 12rpx 32rpx 24rpx;
	flex-shrink: 0;
}

.weekbar-head {
	display: flex;
	align-items: center;
	justify-content: center;
	margin-bottom: 18rpx;
}

.week-arrow {
	font-size: 44rpx;
	font-weight: 200;
	color: var(--text-3);
	padding: 0 28rpx;
	line-height: 1;
}

.week-range {
	font-size: 26rpx;
	font-weight: 600;
	color: var(--text-2);
}

.week-strip {
	display: flex;
	justify-content: space-between;
	background: var(--strip);
	border-radius: 36rpx;
	padding: 20rpx 16rpx;
	box-shadow: var(--soft-shadow);
}

.day-pill {
	width: 80rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
}

.pill-wd {
	font-size: 22rpx;
	color: var(--text-3);
	font-weight: 500;
}

.pill-num {
	width: 64rpx;
	height: 64rpx;
	border-radius: 22rpx;
	margin-top: 10rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 28rpx;
	font-weight: 600;
	color: var(--text-1);
}

.pill-dots {
	display: flex;
	margin-top: 10rpx;
}

.pill-dot {
	width: 8rpx;
	height: 8rpx;
	border-radius: 50%;
	background: var(--dot);
	margin: 0 2rpx;
}

.pill-dot--on {
	background: var(--theme-primary);
}

.pill-dot--done {
	background: var(--ok);
}

.day-pill--today .pill-num {
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
	box-shadow: 0 8rpx 20rpx var(--theme-ring);
}

.day-pill--today .pill-wd {
	color: var(--theme-primary-strong);
	font-weight: 700;
}

.day-pill--selected .pill-num {
	box-shadow: 0 0 0 4rpx var(--card), 0 0 0 8rpx var(--theme-primary);
}

.loading-tip {
	text-align: center;
	font-size: 24rpx;
	color: var(--text-3);
	padding: 16rpx 0;
	flex-shrink: 0;
}

/* ====== 列表 ====== */
.day-list {
	flex: 1;
	min-height: 0;
}

.day-list-inner {
	/* 底部留出悬浮操作条的高度（108rpx）+ 上下间距 + 安全区，
	 * 否则最后一张日卡会被浮在上面的操作条挡住滚不出来。
	 * 注意：简写里不能混 constant()/env()，不支持时整条 padding 会被丢弃 */
	padding: 0 32rpx 180rpx;
	padding-bottom: calc(180rpx + constant(safe-area-inset-bottom));
	padding-bottom: calc(180rpx + env(safe-area-inset-bottom));
}

/* ====== 今日大卡 ====== */
.today-card {
	background: var(--card);
	border-radius: 44rpx;
	box-shadow: var(--card-shadow);
	overflow: hidden;
	margin-bottom: 28rpx;
}

.today-head {
	background: linear-gradient(135deg, var(--theme-primary) 0%, var(--theme-secondary) 100%);
	padding: 32rpx 36rpx 28rpx;
	color: #fff;
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.today-head-left {
	display: flex;
	flex-direction: column;
}

.today-kicker {
	font-size: 22rpx;
	opacity: 0.85;
	letter-spacing: 2rpx;
}

.today-title {
	font-size: 40rpx;
	font-weight: 800;
	margin-top: 6rpx;
}

.ring {
	width: 92rpx;
	height: 92rpx;
	border-radius: 50%;
	/* 不支持 conic-gradient 的基础库会退化为半透明白圆 */
	background: rgba(255, 255, 255, 0.28);
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}

.ring-text {
	width: 72rpx;
	height: 72rpx;
	border-radius: 50%;
	background: #8f86dc;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 22rpx;
	font-weight: 700;
	color: #fff;
}

.theme-dark .ring-text {
	background: #6f67c4;
}

/* ====== 餐次行（今日卡内） ====== */
.meal-row {
	display: flex;
	align-items: flex-start;
	padding: 26rpx 32rpx;
	border-bottom: 1rpx solid var(--line);
}

.meal-row:last-child {
	border-bottom: none;
}

.meal-key {
	flex: 0 0 108rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
}

.meal-ico {
	width: 60rpx;
	height: 60rpx;
	border-radius: 20rpx;
	display: flex;
	align-items: center;
	justify-content: center;
}

.meal-name {
	font-size: 22rpx;
	font-weight: 600;
	color: var(--text-2);
	margin-top: 8rpx;
}

.m-breakfast .meal-ico {
	background: rgba(245, 166, 35, 0.14);
}

.m-lunch .meal-ico {
	background: rgba(255, 122, 69, 0.14);
}

.m-dinner .meal-ico {
	background: rgba(124, 108, 224, 0.14);
}

.m-snack .meal-ico {
	background: rgba(52, 195, 143, 0.14);
}

.dishes {
	flex: 1;
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	margin-left: 24rpx;
}

.dish {
	display: inline-flex;
	align-items: center;
	height: 60rpx;
	padding: 0 22rpx 0 16rpx;
	border-radius: 30rpx;
	background: var(--chip);
	border: 2rpx solid var(--chip-line);
	margin: 0 14rpx 14rpx 0;
}

.dish-check {
	width: 30rpx;
	height: 30rpx;
	border-radius: 50%;
	border: 3rpx solid #cfcadf;
	flex-shrink: 0;
	display: flex;
	align-items: center;
	justify-content: center;
}

.theme-dark .dish-check {
	border-color: #55506a;
}

.dish-check--done {
	background: var(--ok);
	border-color: var(--ok);
}

.dish-text {
	font-size: 26rpx;
	color: var(--text-1);
	margin-left: 12rpx;
}

.dish--done {
	background: var(--ok-soft);
	border-color: transparent;
}

.theme-dark .dish--done {
	border-color: rgba(29, 158, 117, 0.3);
}

.dish--done .dish-text {
	color: #7d8b86;
}

.theme-dark .dish--done .dish-text {
	color: #8fa39b;
}

.dish-add {
	display: inline-flex;
	align-items: center;
	height: 60rpx;
	padding: 0 24rpx;
	border-radius: 30rpx;
	border: 2rpx dashed var(--dash);
	font-size: 24rpx;
	color: var(--text-3);
	margin-bottom: 14rpx;
}

.dish-empty {
	flex: 1;
	box-sizing: border-box;
	display: flex;
	align-items: center;
	height: 60rpx;
	padding: 0 24rpx;
	border-radius: 30rpx;
	border: 2rpx dashed var(--dash);
	font-size: 24rpx;
	color: var(--text-3);
	margin-bottom: 14rpx;
}

/* ====== 紧凑日卡 ====== */
.day-card {
	background: var(--card);
	border-radius: 36rpx;
	box-shadow: var(--soft-shadow);
	padding: 24rpx 28rpx 20rpx;
	margin-bottom: 20rpx;
}

.day-card-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 16rpx;
}

.day-card-left {
	display: flex;
	align-items: baseline;
}

.day-card-name {
	font-size: 28rpx;
	font-weight: 700;
	color: var(--text-1);
}

.day-card-date {
	font-size: 22rpx;
	color: var(--text-3);
	margin-left: 14rpx;
}

.day-card-progress {
	font-size: 22rpx;
	color: var(--ok);
	font-weight: 600;
}

.mini-meals {
	display: flex;
	flex-direction: column;
}

.mini-row,
.mini-empty-row {
	display: flex;
	align-items: flex-start;
	margin-bottom: 12rpx;
}

.mini-dot {
	width: 12rpx;
	height: 12rpx;
	border-radius: 50%;
	flex-shrink: 0;
	margin-top: 14rpx;
}

.mini-dot--muted {
	background: var(--dot);
}

.mini-name {
	font-size: 22rpx;
	color: var(--text-3);
	flex: 0 0 52rpx;
	margin-left: 16rpx;
	line-height: 40rpx;
}

.mini-dishes {
	flex: 1;
	display: flex;
	flex-wrap: wrap;
}

.mini-dish {
	font-size: 24rpx;
	line-height: 40rpx;
	padding: 0 18rpx;
	border-radius: 20rpx;
	background: var(--chip);
	/* 底色调淡后靠描边撑住轮廓，否则在白卡上几乎看不见 */
	border: 2rpx solid var(--chip-line);
	color: var(--text-1);
	margin: 0 10rpx 10rpx 0;
}

.mini-dish--done {
	background: var(--ok-soft);
	border-color: transparent;
	color: #8a9792;
}

.theme-dark .mini-dish--done {
	color: #8fa39b;
}

.mini-empty {
	font-size: 24rpx;
	color: #c9c5d8;
	line-height: 40rpx;
}

.theme-dark .mini-empty {
	color: #5b576b;
}

.day-card-foot {
	display: flex;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	height: 56rpx;
	border-radius: 28rpx;
	/* 透明底 + 虚线描边，和今日卡里的「+ 添加」保持同一套语言 */
	background: transparent;
	border: 2rpx dashed var(--dash);
	margin-top: 8rpx;
}

.day-card-foot:active {
	opacity: 0.7;
}

.foot-plus {
	font-size: 30rpx;
	color: var(--theme-primary-strong);
	margin-right: 8rpx;
	line-height: 1;
}

.foot-text {
	font-size: 24rpx;
	color: var(--text-2);
	font-weight: 500;
}

/* ====== 底部悬浮操作条 ====== */
/* 绝对定位浮在列表之上（设计图效果）：列表可以滚到它下面，
 * 四周露出页面渐变背景，所以胶囊四角都要是圆的 */
.bottom-wrap {
	position: absolute;
	left: 0;
	right: 0;
	bottom: 0;
	padding: 8rpx 24rpx 20rpx;
	/* 悬浮条自身处理安全区，避免全局 .safe-area-bottom 被 scoped 样式覆盖 */
	padding-bottom: calc(20rpx + constant(safe-area-inset-bottom));
	padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
}

.bottom-bar {
	box-sizing: border-box;
	height: 108rpx;
	border-radius: 54rpx;
	background: var(--bar);
	box-shadow: 0 20rpx 60rpx rgba(60, 45, 120, 0.16);
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 0 16rpx 0 36rpx;
}

.theme-dark .bottom-bar {
	box-shadow: 0 20rpx 60rpx rgba(0, 0, 0, 0.4);
}

.progress {
	display: flex;
	align-items: baseline;
}

.progress-num {
	font-size: 38rpx;
	font-weight: 800;
	color: var(--ok);
}

.progress-total {
	font-size: 22rpx;
	color: var(--text-3);
	margin-left: 10rpx;
}

.bar-btns {
	display: flex;
	align-items: center;
}

.btn-ghost {
	display: flex;
	align-items: center;
	/* 加描边后要 border-box，否则会比右侧实心按钮高 4rpx */
	box-sizing: border-box;
	height: 76rpx;
	padding: 0 28rpx;
	border-radius: 38rpx;
	background: var(--ghost);
	border: 2rpx solid var(--ghost-line);
	margin-right: 16rpx;
}

.btn-ghost:active,
.btn-primary:active {
	opacity: 0.7;
}

.btn-ghost-text {
	font-size: 26rpx;
	font-weight: 600;
	color: var(--ghost-text);
	margin-left: 8rpx;
}

.btn-primary {
	display: flex;
	align-items: center;
	height: 76rpx;
	padding: 0 32rpx;
	border-radius: 38rpx;
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	box-shadow: 0 12rpx 28rpx var(--theme-ring);
}

.btn-primary-text {
	font-size: 26rpx;
	font-weight: 600;
	color: #fff;
	margin-left: 8rpx;
}
</style>
