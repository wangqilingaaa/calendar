<template>
	<view class="stats-page" :class="[pageThemeClass, { 'stats-dark': isDark }]">
		<!-- 头部 -->
		<view class="stats-head" :style="headStyle">
			<text class="head-back" @tap="goBack">‹</text>
			<text class="head-title">统计</text>
			<view class="head-spacer"></view>
		</view>

		<!-- 模式切换 -->
		<view class="period-row">
			<view v-for="p in periods" :key="p.id" class="period-chip" :class="{ active: period === p.id }"
				@tap="period = p.id">{{ p.label }}</view>
		</view>

		<!-- ====== 概览卡片 ====== -->
		<view class="card overview-card">
			<view class="ov-item">
				<text class="ov-num">{{ activeDays }}</text>
				<text class="ov-label">活跃天</text>
			</view>
			<view class="ov-item">
				<text class="ov-num">{{ totalEvents }}</text>
				<text class="ov-label">总次数</text>
			</view>
			<view class="ov-item">
				<text class="ov-num">{{ uniqueTypes }}</text>
				<text class="ov-label">类别</text>
			</view>
		</view>

		<!-- ====== 力量训练 ====== -->
		<view v-if="gymHasAnyData" class="person-card gym-card">
			<view class="pc-head">
				<view class="pc-head-left">
					<app-icon name="exercise" :size="36" :color="GYM_COLOR" />
					<text class="pc-name gym-name">力量训练</text>
				</view>
				<text class="pc-total">{{ gymStats.trainingDays }} 天 · {{ gymStats.recordCount }} 条</text>
			</view>

			<view v-if="gymPersonOptions.length > 1" class="gym-person-chips">
				<view class="gym-person-chip" :class="{ active: gymPersonFilter === 'all' }"
					@tap="gymPersonFilter = 'all'">全部</view>
				<view v-for="p in gymPersonOptions" :key="p.id" class="gym-person-chip"
					:class="{ active: gymPersonFilter === p.id }"
					:style="gymPersonFilter === p.id ? { backgroundColor: p.color, borderColor: p.color } : {}"
					@tap="gymPersonFilter = p.id">{{ p.name }}</view>
			</view>

			<view class="gym-metrics" v-if="gymStats.hasData">
				<view class="gym-metric">
					<text class="gym-metric-value">{{ gymStats.totalSets }}</text>
					<text class="gym-metric-label">总组数</text>
				</view>
				<view class="gym-metric">
					<text class="gym-metric-value">{{ formatVolume(gymStats.totalVolume) }}</text>
					<text class="gym-metric-label">训练容量</text>
				</view>
				<view class="gym-metric">
					<text class="gym-metric-value">{{ gymStats.actionCount }}</text>
					<text class="gym-metric-label">动作</text>
				</view>
			</view>

			<text v-if="!gymStats.hasData" class="empty-text">本期该人物没有训练记录</text>

			<view v-if="gymStats.trend.points.length > 1" class="gym-block">
				<view class="gym-section-head">
					<text class="gym-section-title">{{ gymStats.trend.label }}</text>
				</view>
				<view class="gym-chart-wrap">
					<trend-line-chart :points="gymStats.trend.points" :color="GYM_COLOR" :unit="gymStats.trend.unit"
						:precision="0" :show-value="gymStats.trend.points.length <= 7" :grid-color="GYM_GRID_COLOR"
						:fade-color="GYM_FADE_COLOR" :dark="isDark" />
				</view>
			</view>

			<view class="gym-block" v-if="gymStats.hasData">
				<view class="gym-section-head">
					<text class="gym-section-title">动作排行</text>
					<text class="gym-section-hint">{{ gymStats.hasVolume ? "按训练容量" : "按组数" }}</text>
				</view>
				<view v-for="item in visibleGymActions" :key="item.name" class="gym-action"
					@tap="toggleActionTrend(item)">
					<view class="gym-action-row">
						<view class="gym-action-main">
							<view class="gym-action-title">
								<text class="gym-action-name">{{ item.name }}</text>
								<text v-if="item.trackingType" class="gym-type-tag">{{ gymTrackingLabel(item.trackingType)
									}}</text>
							</view>
							<text class="gym-action-meta">{{ item.metaText }}</text>
						</view>
						<view class="gym-action-bar">
							<view class="pct-bar-track">
								<view class="pct-bar-fill"
									:style="{ width: item.barPercent + '%', backgroundColor: GYM_COLOR }">
								</view>
							</view>
							<text class="gym-action-value">{{ item.valueText }}</text>
							<text v-if="item.e1rmPoints.length > 1" class="gym-action-caret"
								:class="{ open: expandedAction === item.name }">▾</text>
						</view>
					</view>
					<view v-if="expandedAction === item.name" class="gym-action-chart">
						<text class="gym-chart-caption">估算 1RM 趋势 · Epley 公式</text>
						<trend-line-chart :points="item.e1rmPoints" :color="GYM_COLOR" unit="kg"
							:show-value="item.e1rmPoints.length <= 7" :grid-color="GYM_GRID_COLOR"
							:fade-color="GYM_FADE_COLOR" :dark="isDark" />
						<text v-if="item.hasHighReps" class="gym-chart-note">
							含超过 12 次的记录，估算值偏差较大
						</text>
					</view>
				</view>
				<view v-if="gymStats.rankedActions.length > GYM_TOP_N" class="gym-more"
					@tap="showAllActions = !showAllActions">
					<text>{{ showAllActions ? "收起" : `展开全部 ${gymStats.rankedActions.length} 个动作` }}</text>
				</view>
			</view>

			<view v-if="gymStats.personSummaries.length > 1" class="gym-persons">
				<view v-for="p in gymStats.personSummaries" :key="p.id" class="gym-person">
					<view class="pc-dot" :style="{ backgroundColor: p.color }"></view>
					<text class="gym-person-text">{{ p.name }} {{ p.days }}天/{{ p.sets }}组</text>
				</view>
			</view>
		</view>

		<!-- ====== 身体数据 ====== -->
		<view v-if="bodyStats.hasData" class="card body-panel">
			<view class="body-head">
				<view class="body-title-wrap">
					<app-icon name="weight" :size="34" color="#FF6B6B" />
					<text class="body-title">身体数据</text>
				</view>
				<text class="body-times">{{ bodyStats.count }} 次记录 · 最近 {{ bodyStats.latest.date }}</text>
			</view>

			<view class="body-summary">
				<view class="body-metric">
					<text class="body-metric-label">最新体重</text>
					<text class="body-metric-value">{{ bodyStats.latest.weightText }}</text>
				</view>
				<view class="body-metric">
					<text class="body-metric-label">体脂率</text>
					<text class="body-metric-value">{{ bodyStats.latest.fatText }}</text>
				</view>
				<view class="body-metric">
					<text class="body-metric-label">BMI</text>
					<text class="body-metric-value">{{ bodyStats.latest.bmiText }}</text>
				</view>
			</view>

			<view v-if="bodyStats.trendOptions.length" class="body-trend">
				<view class="body-trend-chips">
					<view v-for="opt in bodyStats.trendOptions" :key="opt.key" class="body-trend-chip"
						:class="{ 'body-trend-chip--active': bodyStats.activeMetric.key === opt.key }"
						@tap="bodyMetricKey = opt.key">{{ opt.label }}</view>
				</view>
				<view class="body-chart-wrap">
					<trend-line-chart :points="bodyStats.trendPoints" :color="bodyStats.activeMetric.color"
						:unit="bodyStats.activeMetric.unit" :dark="isDark" />
				</view>
			</view>
		</view>

		<!-- ====== 人物卡片 ====== -->
		<view v-for="person in personStats" :key="person.id" class="person-card">
			<!-- 人物头部 -->
			<view class="pc-head">
				<view class="pc-head-left">
					<view class="pc-dot" :style="{ backgroundColor: person.color }"></view>
					<text class="pc-name">{{ person.name }}</text>
				</view>
				<text class="pc-total">{{ person.total }} 次</text>
			</view>

			<!-- 类别列表 -->
			<view v-if="person.displayTypes.length" class="pc-types">
				<view v-for="t in person.displayTypes" :key="t.id" class="pc-type-item">
					<view class="pct-left">
						<app-icon :name="t.id" :size="36" :color="t.color" />
						<text class="pct-name">{{ t.name }}</text>
					</view>
					<view class="pct-right">
						<view class="pct-bar-track">
							<view class="pct-bar-fill" :style="{
								width:
									barPercent(
										person.maxTypeTotal,
										t.total,
									) + '%',
								backgroundColor: t.color,
							}"></view>
						</view>
						<text class="pct-count">{{ t.total }}</text>
					</view>
				</view>
			</view>

			<text v-if="!person.displayTypes.length" class="empty-text">暂无数据</text>
		</view>

		<view v-if="!personStats.length" class="empty-card">
			<text class="empty-text">暂无数据，去日历添加事件吧</text>
		</view>
	</view>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { onShow } from "@dcloudio/uni-app";
import {
	getDateRangeEvents,
	aggregateByPersonThenType,
	PERSONS,
	dateKey,
} from "@/store/calendar.js";
import { loadPersons, normalizePersonId } from "@/store/persons.js";
import { queryBodyMetricsByRange } from "@/api/body-metrics.js";
import { getTheme } from "@/store/theme.js";
import { getCurrentProfileThemeClass } from "@/store/profile-theme.js";
import {
	formatGymDuration,
	formatGymDistance,
	gymTrackingLabel,
} from "@/utils/exercise.js";
import AppIcon from "@/components/app-icon/index.vue";
import TrendLineChart from "@/components/trend-line-chart/index.vue";

const isDark = ref(getTheme() === "dark");
const pageThemeClass = ref(getCurrentProfileThemeClass());

// 统计页从“我的”页面返回时，需要刷新根节点主题类，保证配色同步到最新资料。
onShow(() => {
	isDark.value = getTheme() === "dark";
	pageThemeClass.value = getCurrentProfileThemeClass();
});

/* ---- 状态栏 & 胶囊按钮适配（微信 / APK 兼容） ---- */
const headStyle = computed(() => {
	const sys = uni.getSystemInfoSync();
	const statusBarHeight = sys.statusBarHeight || 0;
	try {
		// #ifdef MP-WEIXIN
		const menu = uni.getMenuButtonBoundingClientRect();
		if (menu && menu.bottom) {
			const navHeight = menu.bottom + 8;
			const padRight = sys.windowWidth - menu.left + 12;
			return {
				paddingTop: statusBarHeight + "px",
				height: navHeight - statusBarHeight + "px",
				lineHeight: menu.height + "px",
				paddingLeft: "20px",
				paddingRight: padRight + "px",
			};
		}
		// #endif
		// APK / H5 回退
		return {
			paddingTop: statusBarHeight + "px",
			height: "44px",
			lineHeight: "44px",
			paddingLeft: "20px",
			paddingRight: "20px",
		};
	} catch (e) {
		return {
			paddingTop: statusBarHeight + "px",
			height: "44px",
			lineHeight: "44px",
			paddingLeft: "20px",
			paddingRight: "20px",
		};
	}
});

const periods = [
	{ id: "week", label: "本周" },
	{ id: "month", label: "本月" },
        { id: "lastMonth", label: "上个月" },
];
const period = ref("week");

const stats = ref({ week: [], month: [], lastMonth: [] });
const rawEvents = ref({ week: [], month: [], lastMonth: [] });
const activeDaysCount = ref({ week: 0, month: 0, lastMonth: 0 });
/* 身体测量记录只跟当前账号走，独立于日记事件聚合 */
const bodyRecords = ref({ week: [], month: [], lastMonth: [] });
const bodyMetricKey = ref("weight_kg");

/* ---- 动态人物列表 ---- */
const persons = ref(PERSONS);

function getSeedPersons(list = []) {
	const seed = list.slice();
	PERSONS.forEach((person) => {
		if (!seed.find((item) => item.id === person.id)) seed.push(person);
	});
	return seed;
}

function formatBodyNumber(value) {
	if (typeof value !== "number" || Number.isNaN(value)) return "--";
	return String(Number(value.toFixed(1)));
}

/* ---- 力量训练统计 ---- */
const GYM_COLOR = "#4CAF50";
const GYM_GRID_COLOR = "rgba(76, 175, 80, 0.25)";
const GYM_FADE_COLOR = "rgba(76, 175, 80, 0.5)";
const GYM_TOP_N = 5;
// Epley 公式在 12 次以内较可靠，超过后估算偏差明显，需要提示
const HIGH_REP_THRESHOLD = 12;

const expandedAction = ref("");
const showAllActions = ref(false);
const gymPersonFilter = ref("all");

// 周期切换后展开状态不再对应，回到收纳态避免展示错位
watch(period, () => {
	expandedAction.value = "";
	showAllActions.value = false;
	gymPersonFilter.value = "all";
});

function toNumber(value) {
	const num = Number(value);
	return Number.isFinite(num) ? num : 0;
}

function formatVolume(value) {
	if (!Number.isFinite(value) || value <= 0) return "0";
	return value >= 1000 ? `${(value / 1000).toFixed(1)}t` : `${Math.round(value)}kg`;
}

function formatWeightNumber(value) {
	return String(Number(Number(value).toFixed(2)));
}

/** 动作副文案：负重的按次数组展示最大重量，有氧/计时动作展示累计时长与距离 */
function buildGymActionMeta(item) {
	const weightText =
		item.maxWeight > 0 ? `最重 ${formatWeightNumber(item.maxWeight)}kg` : "";
	if (item.hasRepsSets) {
		return `${item.sets}组 · ${weightText || "自重"}`;
	}
	const durationText = formatGymDuration(item.duration);
	const distanceText = item.distance > 0 ? formatGymDistance(item.distance) : "";
	const loadText =
		item.maxWeight > 0 ? `负重 ${formatWeightNumber(item.maxWeight)}kg` : "";
	if (item.hasCardio) {
		return [durationText, distanceText, loadText].filter(Boolean).join(" · ");
	}
	return [`${item.sets}组`, durationText, distanceText, weightText]
		.filter(Boolean)
		.join(" · ");
}

/** 将某天归到所在自然周（周一）的日期键 */
function mondayKeyOf(dateText) {
	const [year, month, day] = dateText.split("-").map(Number);
	const date = new Date(year, month - 1, day);
	date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
	return dateKey(date.getFullYear(), date.getMonth(), date.getDate());
}

/** 月维度趋势按自然周聚合，避免日容量在整月视图里呈锯齿噪声 */
function buildWeeklyTrendPoints(byDate, useVolume) {
	const buckets = {};
	Object.keys(byDate).forEach((date) => {
		const key = mondayKeyOf(date);
		if (!buckets[key]) buckets[key] = 0;
		buckets[key] += useVolume ? byDate[date].volume : byDate[date].sets;
	});
	return Object.keys(buckets)
		.sort()
		.map((key) => {
			const [, month, day] = key.split("-").map(Number);
			return {
				id: key,
				date: key,
				label: `${month}/${day}`,
				value: useVolume ? Math.round(buckets[key]) : buckets[key],
			};
		});
}

function buildGymStats(events, personList, periodId = "week") {
	const gymEvents = events.filter((event) => event.source === "gym");
	const result = {
		hasData: gymEvents.length > 0,
		recordCount: gymEvents.length,
		trainingDays: 0,
		totalSets: 0,
		totalVolume: 0,
		hasVolume: false,
		actionCount: 0,
		rankedActions: [],
		trend: { label: "", unit: "", points: [] },
		personSummaries: [],
	};
	if (!gymEvents.length) return result;

	const personMap = {};
	getSeedPersons(personList).forEach((person) => {
		personMap[person.id] = person;
	});

	const daySet = new Set();
	const byDate = {};
	const byAction = {};
	const byPerson = {};

	gymEvents.forEach((event) => {
		const date = event.date || "";
		const sets = Array.isArray(event.sets) ? event.sets : [];
		const trackingType = event.trackingType || "";
		const action = event.action || event.title || "未命名动作";

		if (!byAction[action]) {
			byAction[action] = {
				name: action,
				trackingType: "",
				sets: 0,
				volume: 0,
				maxWeight: 0,
				duration: 0,
				distance: 0,
				hasRepsSets: false,
				hasCardio: false,
				e1rmByDate: {},
				hasHighReps: false,
			};
		}
		const actionStat = byAction[action];
		if (!actionStat.trackingType && trackingType) {
			actionStat.trackingType = trackingType;
		}
		if (trackingType === "cardio") actionStat.hasCardio = true;

		// 组明细逐组累加：次数×负重算容量，时长/距离单独累计供计时与有氧动作展示
		let setCount = 0;
		let volume = 0;
		let duration = 0;
		let distance = 0;
		sets.forEach((set) => {
			const reps = toNumber(set.reps);
			const weight = toNumber(set.weight_kg);
			const setDuration = toNumber(set.duration_sec);
			const setDistance = toNumber(set.distance_m);
			if (reps > 0 || setDuration > 0) setCount += 1;
			volume += reps * weight;
			duration += setDuration;
			distance += setDistance;
			if (reps > 0) actionStat.hasRepsSets = true;
			if (weight > actionStat.maxWeight) actionStat.maxWeight = weight;
			// 强度进度用估算 1RM（Epley）衡量，避免“加重降次”被误判为进步；
			// 自重记录没有外部负荷，不进入折线。
			if (weight > 0 && reps > 0 && date) {
				const e1rm = weight * (1 + reps / 30);
				if (!actionStat.e1rmByDate[date] || e1rm > actionStat.e1rmByDate[date]) {
					actionStat.e1rmByDate[date] = e1rm;
				}
				if (reps > HIGH_REP_THRESHOLD) actionStat.hasHighReps = true;
			}
		});

		if (date) daySet.add(date);
		result.totalSets += setCount;
		result.totalVolume += volume;

		if (date) {
			if (!byDate[date]) byDate[date] = { sets: 0, volume: 0 };
			byDate[date].sets += setCount;
			byDate[date].volume += volume;
		}

		actionStat.sets += setCount;
		actionStat.volume += volume;
		actionStat.duration += duration;
		actionStat.distance += distance;

		const personId = normalizePersonId(event.person || "both", personList);
		if (!byPerson[personId]) byPerson[personId] = { days: new Set(), sets: 0 };
		if (date) byPerson[personId].days.add(date);
		byPerson[personId].sets += setCount;
	});

	result.trainingDays = daySet.size;
	result.actionCount = Object.keys(byAction).length;

	// 有重量记录时容量是更贴近训练强度的口径；纯自重组用组数兜底
	const useVolume = result.totalVolume > 0;
	result.hasVolume = useVolume;
	const actionList = Object.values(byAction)
		.map((item) => ({
			...item,
			sortValue: useVolume ? item.volume : item.sets,
			e1rmPoints: Object.keys(item.e1rmByDate)
				.sort()
				.map((date) => ({
					id: date,
					date,
					value: Number(item.e1rmByDate[date].toFixed(1)),
				})),
		}))
		.sort((a, b) => b.sortValue - a.sortValue || b.sets - a.sets);
	const maxSortValue = actionList.length
		? Math.max(...actionList.map((item) => item.sortValue))
		: 0;

	result.rankedActions = actionList.map((item) => ({
		name: item.name,
		trackingType: item.trackingType,
		e1rmPoints: item.e1rmPoints,
		hasHighReps: item.hasHighReps,
		metaText: buildGymActionMeta(item),
		valueText:
			useVolume && item.volume > 0
				? formatVolume(item.volume)
				: item.hasRepsSets || item.duration <= 0
					? `${item.sets}组`
					: formatGymDuration(item.duration),
		barPercent: maxSortValue > 0 ? Math.max(Math.round((item.sortValue / maxSortValue) * 100), 4) : 0,
	}));

	// 周视图按天看节奏；月维度聚合到自然周，日和周的噪声尺度差别很大
	const bucketWeekly = periodId !== "week";
	const trendPoints = bucketWeekly
		? buildWeeklyTrendPoints(byDate, useVolume)
		: Object.keys(byDate)
			.sort()
			.map((date) => ({
				id: date,
				date,
				value: useVolume ? Math.round(byDate[date].volume) : byDate[date].sets,
			}));
	result.trend = {
		label: `${useVolume ? "容量趋势" : "组数趋势"}${bucketWeekly ? " · 按周" : ""}`,
		unit: useVolume ? "kg" : "组",
		points: trendPoints,
	};

	result.personSummaries = Object.keys(byPerson)
		.map((personId) => {
			const info = personMap[personId] || { name: personId, color: "#9B59B6" };
			return {
				// byPerson 的键会被对象隐式转成字符串，这里统一按字符串输出，
				// 保证 chip 选中值与 normalizePersonId 的筛选比较口径一致。
				id: String(personId),
				name: info.name,
				color: info.color,
				days: byPerson[personId].days.size,
				sets: byPerson[personId].sets,
			};
		})
		.sort((a, b) => b.sets - a.sets);

	return result;
}

const selectedGymEvents = computed(() => {
	const gymEvents = (rawEvents.value[period.value] || []).filter(
		(event) => event.source === "gym",
	);
	if (gymPersonFilter.value === "all") return gymEvents;
	// normalizePersonId 可能返回数字 id，而筛选值来自字符串化的 chip id，
	// 必须统一按字符串比较，否则会筛选出空集
	const target = String(gymPersonFilter.value);
	return gymEvents.filter(
		(event) =>
			String(normalizePersonId(event.person || "both", persons.value)) === target,
	);
});

// 卡片可见性只看周期内是否有健身数据，与人物筛选解耦：
// 即使筛选值异常导致子集为空，也能保留 chips 让用户切回去
const gymHasAnyData = computed(() =>
	(rawEvents.value[period.value] || []).some((event) => event.source === "gym"),
);

const gymStats = computed(() =>
	buildGymStats(selectedGymEvents.value, persons.value, period.value),
);

// 筛选 chips 始终基于该周期全部人物，切换筛选时不收缩选项
const gymPersonOptions = computed(
	() =>
		buildGymStats(
			(rawEvents.value[period.value] || []).filter(
				(event) => event.source === "gym",
			),
			persons.value,
			period.value,
		).personSummaries,
);

watch(gymPersonOptions, (options) => {
	if (
		gymPersonFilter.value !== "all" &&
		!options.some((person) => person.id === gymPersonFilter.value)
	) {
		gymPersonFilter.value = "all";
	}
});

const visibleGymActions = computed(() =>
	showAllActions.value
		? gymStats.value.rankedActions
		: gymStats.value.rankedActions.slice(0, GYM_TOP_N),
);

function toggleActionTrend(item) {
	if (item.e1rmPoints.length <= 1) return;
	expandedAction.value = expandedAction.value === item.name ? "" : item.name;
}

async function loadStats() {
	const now = new Date();

	// 本周
	const dow = now.getDay() === 0 ? 7 : now.getDay();
	const monday = new Date(now);
	monday.setDate(now.getDate() - dow + 1);
	const sunday = new Date(monday);
	sunday.setDate(monday.getDate() + 6);
	const weekRange = [
		dateKey(monday.getFullYear(), monday.getMonth(), monday.getDate()),
		dateKey(sunday.getFullYear(), sunday.getMonth(), sunday.getDate()),
	];

	// 本月
	const monthRange = [
		dateKey(now.getFullYear(), now.getMonth(), 1),
		dateKey(
			now.getFullYear(),
			now.getMonth(),
			new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
		),
	];

	// 上个月
	// 这里先定位到上个月 1 号，再取该月最后一天。
	// 这样跨年场景（例如 1 月查看上一年 12 月）也能自然兼容。
	const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
	const lastMonthRange = [
		dateKey(lastMonthDate.getFullYear(), lastMonthDate.getMonth(), 1),
		dateKey(
			lastMonthDate.getFullYear(),
			lastMonthDate.getMonth(),
			new Date(
				lastMonthDate.getFullYear(),
				lastMonthDate.getMonth() + 1,
				0,
			).getDate(),
		),
	];

	const [
		weekEvents,
		monthEvents,
		lastMonthEvents,
		weekBody,
		monthBody,
		lastMonthBody,
	] = await Promise.all([
		getDateRangeEvents(...weekRange),
		getDateRangeEvents(...monthRange),
		getDateRangeEvents(...lastMonthRange),
		queryBodyMetricsByRange(...weekRange).catch(() => null),
		queryBodyMetricsByRange(...monthRange).catch(() => null),
		queryBodyMetricsByRange(...lastMonthRange).catch(() => null),
	]);

	bodyRecords.value = {
		week: Array.isArray(weekBody?.records) ? weekBody.records : [],
		month: Array.isArray(monthBody?.records) ? monthBody.records : [],
		lastMonth: Array.isArray(lastMonthBody?.records) ? lastMonthBody.records : [],
	};

	// 体重趋势改由身体测量记录承载，旧「体重」日记事件不再进入统计口径
	const dropLegacyWeight = (events) =>
		events.filter((event) => event.type !== "weight");
	const weekStatsEvents = dropLegacyWeight(weekEvents);
	const monthStatsEvents = dropLegacyWeight(monthEvents);
	const lastMonthStatsEvents = dropLegacyWeight(lastMonthEvents);

	rawEvents.value = {
		week: weekStatsEvents,
		month: monthStatsEvents,
		lastMonth: lastMonthStatsEvents,
	};
	stats.value = {
		week: aggregateByPersonThenType(weekStatsEvents, persons.value),
		month: aggregateByPersonThenType(monthStatsEvents, persons.value),
		lastMonth: aggregateByPersonThenType(lastMonthStatsEvents, persons.value),
	};
	activeDaysCount.value = {
		week: new Set(weekStatsEvents.map((event) => event.date || "")).size,
		month: new Set(monthStatsEvents.map((event) => event.date || "")).size,
		lastMonth: new Set(lastMonthStatsEvents.map((event) => event.date || "")).size,
	};
}

// 这里保留初始化时先拉人物、再拉统计的顺序，
// 是为了保证统计分组使用的是最新人物列表，而不是旧的兜底常量。
(async () => {
	persons.value = await loadPersons();
	await loadStats();
})();

const personStats = computed(() =>
	(stats.value[period.value] || []).map((person) => ({
		...person,
		displayTypes: person.types,
		maxTypeTotal: Math.max(
			1,
			...person.types.map((type) => type.total),
		),
	})),
);

/* ---- 身体数据面板（仅当前账号） ---- */
const BODY_TREND_METRICS = [
	{ key: "weight_kg", label: "体重", unit: "kg", color: "#FF6B6B" },
	{ key: "body_fat_pct", label: "体脂率", unit: "%", color: "#FF9800" },
	{ key: "bmi", label: "BMI", unit: "", color: "#4A90D9" },
	{ key: "chest_cm", label: "胸围", unit: "cm", color: "#E85D75" },
	{ key: "waist_cm", label: "腰围", unit: "cm", color: "#4CAF50" },
	{ key: "hip_cm", label: "臀围", unit: "cm", color: "#9C27B0" },
	{ key: "arm_cm", label: "臂围", unit: "cm", color: "#00ACC1" },
	{ key: "thigh_cm", label: "大腿围", unit: "cm", color: "#8D6E63" },
	{ key: "calf_cm", label: "小腿围", unit: "cm", color: "#607D8B" },
];

function buildBodyPoints(records, metricKey) {
	return records
		.filter((record) => typeof record[metricKey] === "number")
		.map((record) => ({
			id: record.id,
			date: record.date,
			value: record[metricKey],
		}));
}

const bodyStats = computed(() => {
	const records = bodyRecords.value[period.value] || [];
	const latest = records.length ? records[records.length - 1] : null;
	const trendOptions = BODY_TREND_METRICS.filter(
		(metric) => buildBodyPoints(records, metric.key).length > 0,
	);
	const activeMetric =
		trendOptions.find((metric) => metric.key === bodyMetricKey.value) ||
		trendOptions[0] ||
		BODY_TREND_METRICS[0];

	return {
		hasData: records.length > 0,
		count: records.length,
		latest: {
			date: latest ? latest.date : "",
			weightText:
				latest && latest.weight_kg != null
					? `${formatBodyNumber(latest.weight_kg)}kg`
					: "--",
			fatText:
				latest && latest.body_fat_pct != null
					? `${formatBodyNumber(latest.body_fat_pct)}%`
					: "--",
			bmiText:
				latest && latest.bmi != null ? formatBodyNumber(latest.bmi) : "--",
		},
		trendOptions,
		activeMetric,
		trendPoints: buildBodyPoints(records, activeMetric.key).slice(-30),
	};
});

const totalEvents = computed(() =>
	personStats.value.reduce((sum, person) => sum + person.total, 0),
);

const uniqueTypes = computed(() => {
	const set = new Set();
	personStats.value.forEach((person) =>
		person.types.forEach((type) => set.add(type.id)),
	);
	return set.size;
});

const activeDays = computed(() => activeDaysCount.value[period.value] || 0);

function barPercent(max, val) {
	return Math.round((val / max) * 100);
}

function goBack() {
	uni.navigateBack();
}
</script>

<style lang="scss" scoped>
/* ====== 根容器 ====== */
.stats-page {
	background: linear-gradient(180deg,
			var(--theme-page-top) 0%,
			var(--theme-page-mid) 220rpx,
			var(--theme-page-bottom) 100%);
	min-height: 100vh;
	padding-bottom: 60rpx;
}

.stats-dark {
	background: linear-gradient(180deg,
			var(--theme-page-top-dark) 0%,
			var(--theme-page-mid-dark) 220rpx,
			var(--theme-page-bottom-dark) 100%);
}

/* ====== 头部 ====== */
.stats-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.head-back {
	font-size: 52rpx;
	font-weight: 200;
	color: #1a1a1a;
	width: 60rpx;
}

.stats-dark .head-back {
	color: #e5e5e7;
}

.head-title {
	font-size: 34rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.stats-dark .head-title {
	color: #e5e5e7;
}

.head-spacer {
	width: 60rpx;
}

/* ====== 周期切换 ====== */
.period-row {
	display: flex;
	padding: 0 30rpx 20rpx;
}

.period-chip {
	padding: 12rpx 32rpx;
	border-radius: 24rpx;
	font-size: 24rpx;
	color: #999;
	background: #f8f8f8;
	margin-right: 12rpx;
	font-weight: 500;
}

.stats-dark .period-chip {
	color: #8e8e93;
	background: #2c2c2e;
}

.period-chip.active {
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
	font-weight: 600;
	box-shadow: 0 10rpx 20rpx var(--theme-ring);
}

.stats-dark .period-chip.active {
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
}

/* ====== 概览卡片 ====== */
.card {
	margin: 0 24rpx 20rpx;
	padding: 32rpx;
	background: #f8f8f8;
	border-radius: 20rpx;
}

.stats-dark .card {
	background: #2c2c2e;
}

.overview-card {
	display: flex;
	justify-content: space-around;
	padding: 24rpx 28rpx;
	background: linear-gradient(135deg, var(--theme-card-start) 0%, var(--theme-card-end) 100%);
}

.stats-dark .overview-card {
	background: linear-gradient(135deg, var(--theme-card-start-dark) 0%, var(--theme-card-end-dark) 100%);
}

.ov-item {
	text-align: center;
}

.ov-num {
	display: block;
	font-size: 44rpx;
	font-weight: 700;
	color: var(--theme-primary-strong);
}

.stats-dark .ov-num {
	color: var(--theme-primary);
}

.ov-label {
	display: block;
	font-size: 22rpx;
	color: #999;
	margin-top: 4rpx;
}

.stats-dark .ov-label {
	color: #8e8e93;
}

/* ====== 人物卡片 ====== */
.person-card {
	margin: 0 24rpx 20rpx;
	padding: 32rpx;
	background: #f8f8f8;
	border-radius: 20rpx;
}

.stats-dark .person-card {
	background: #2c2c2e;
}

.pc-head {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 20rpx;
	padding-bottom: 20rpx;
	border-bottom: 1rpx solid #eee;
}

.stats-dark .pc-head {
	border-bottom-color: #38383a;
}

.pc-head-left {
	display: flex;
	align-items: center;
}

.pc-dot {
	width: 16rpx;
	height: 16rpx;
	border-radius: 50%;
	margin-right: 12rpx;
}

.pc-name {
	font-size: 30rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.stats-dark .pc-name {
	color: #e5e5e7;
}

.pc-total {
	font-size: 26rpx;
	font-weight: 600;
	color: #999;
}

.stats-dark .pc-total {
	color: #8e8e93;
}

/* ====== 类别列表 ====== */
.pc-types {
	display: flex;
	flex-direction: column;
	margin-bottom: 20rpx;
}

.pc-type-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 14rpx;
}

.pc-type-item:last-child {
	margin-bottom: 0;
}

.pct-left {
	display: flex;
	align-items: center;
	width: 160rpx;
	flex-shrink: 0;
}

.pct-name {
	font-size: 26rpx;
	color: #1a1a1a;
	margin-left: 12rpx;
}

.stats-dark .pct-name {
	color: #e5e5e7;
}

.pct-right {
	flex: 1;
	display: flex;
	align-items: center;
	margin-left: 20rpx;
}

.pct-bar-track {
	flex: 1;
	height: 10rpx;
	background: #fff;
	border-radius: 5rpx;
	overflow: hidden;
}

.stats-dark .pct-bar-track {
	background: #3a3a3c;
}

.pct-bar-fill {
	height: 100%;
	border-radius: 4rpx;
}

.pct-count {
	font-size: 26rpx;
	font-weight: 700;
	color: #1a1a1a;
	margin-left: 16rpx;
	width: 50rpx;
	text-align: right;
	flex-shrink: 0;
}

.stats-dark .pct-count {
	color: #e5e5e7;
}

/* ====== 身体数据 ====== */
.body-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 20rpx;
}

.body-title-wrap {
	display: flex;
	align-items: center;
}

.body-title {
	margin-left: 10rpx;
	font-size: 28rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.stats-dark .body-title {
	color: #e5e5e7;
}

.body-times {
	font-size: 22rpx;
	color: #999;
}

.stats-dark .body-times {
	color: #8e8e93;
}

.body-summary {
	display: flex;
	justify-content: space-between;
	margin-bottom: 20rpx;
}

.body-metric {
	flex: 1;
	padding: 18rpx 20rpx;
	border-radius: 18rpx;
	background: rgba(255, 107, 107, 0.08);
	margin-right: 16rpx;
}

.body-metric:last-child {
	margin-right: 0;
}

.stats-dark .body-metric {
	background: rgba(255, 107, 107, 0.14);
}

.body-metric-label {
	display: block;
	font-size: 22rpx;
	color: #999;
	margin-bottom: 6rpx;
}

.stats-dark .body-metric-label {
	color: #8e8e93;
}

.body-metric-value {
	display: block;
	font-size: 28rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.stats-dark .body-metric-value {
	color: #e5e5e7;
}

.body-trend {
	padding-top: 16rpx;
	border-top: 1rpx solid #eee;
}

.stats-dark .body-trend {
	border-top-color: #38383a;
}

.body-trend-chips {
	display: flex;
	flex-wrap: wrap;
	margin-bottom: 16rpx;
}

.body-trend-chip {
	padding: 8rpx 24rpx;
	border-radius: 999rpx;
	font-size: 22rpx;
	color: #666;
	background: #fff;
	border: 1rpx solid #eee;
	margin: 0 12rpx 8rpx 0;
}

.stats-dark .body-trend-chip {
	color: #aeaeb2;
	background: #3a3a3c;
	border-color: #3a3a3c;
}

.body-trend-chip--active {
	color: #fff !important;
	background: var(--theme-primary) !important;
	border-color: var(--theme-primary) !important;
}

.body-chart-wrap {
	display: flex;
	flex-direction: column;
	align-items: center;
}

/* ====== 力量训练 ====== */
.gym-name {
	margin-left: 10rpx;
}

.gym-person-chips {
	display: flex;
	flex-wrap: wrap;
	margin-bottom: 20rpx;
}

.gym-person-chip {
	padding: 8rpx 24rpx;
	border-radius: 999rpx;
	font-size: 22rpx;
	color: #666;
	background: #fff;
	border: 1rpx solid #eee;
	margin: 0 12rpx 8rpx 0;
}

.stats-dark .gym-person-chip {
	color: #aeaeb2;
	background: #3a3a3c;
	border-color: #3a3a3c;
}

/* 选中态用纯色背景，人物 chip 才能用内联的人物色直接覆盖 */
.gym-person-chip.active {
	background-color: var(--theme-primary);
	border-color: transparent;
	color: #fff;
	font-weight: 600;
}

.gym-metrics {
	display: flex;
	margin-bottom: 8rpx;
}

.gym-metric {
	flex: 1;
	padding: 18rpx 0;
	border-radius: 18rpx;
	background: rgba(76, 175, 80, 0.08);
	margin-right: 16rpx;
	text-align: center;
}

.gym-metric:last-child {
	margin-right: 0;
}

.stats-dark .gym-metric {
	background: rgba(76, 175, 80, 0.14);
}

.gym-metric-value {
	display: block;
	font-size: 32rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.stats-dark .gym-metric-value {
	color: #e5e5e7;
}

.gym-metric-label {
	display: block;
	font-size: 22rpx;
	color: #999;
	margin-top: 4rpx;
}

.stats-dark .gym-metric-label {
	color: #8e8e93;
}

.gym-block {
	margin-top: 20rpx;
	padding-top: 20rpx;
	border-top: 1rpx solid #eee;
}

.stats-dark .gym-block {
	border-top-color: #38383a;
}

.gym-section-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 18rpx;
}

.gym-section-title {
	font-size: 26rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.stats-dark .gym-section-title {
	color: #e5e5e7;
}

.gym-section-hint {
	font-size: 22rpx;
	color: #999;
}

.stats-dark .gym-section-hint {
	color: #8e8e93;
}

.gym-chart-wrap {
	display: flex;
	justify-content: center;
}

.gym-action {
	margin-bottom: 16rpx;
}

.gym-action:last-child {
	margin-bottom: 0;
}

.gym-action-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.gym-action-main {
	width: 200rpx;
	flex-shrink: 0;
	display: flex;
	flex-direction: column;
}

.gym-action-title {
	display: flex;
	align-items: center;
}

.gym-action-title .gym-action-name {
	flex: 1;
	min-width: 0;
}

.gym-type-tag {
	flex-shrink: 0;
	margin-left: 8rpx;
	padding: 0 8rpx;
	border-radius: 6rpx;
	font-size: 18rpx;
	font-weight: 600;
	color: #388e3c;
	background: rgba(76, 175, 80, 0.12);
}

.stats-dark .gym-type-tag {
	color: #81c784;
	background: rgba(76, 175, 80, 0.22);
}

.gym-action-name {
	font-size: 26rpx;
	color: #1a1a1a;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.stats-dark .gym-action-name {
	color: #e5e5e7;
}

.gym-action-meta {
	font-size: 20rpx;
	color: #999;
	margin-top: 2rpx;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.stats-dark .gym-action-meta {
	color: #8e8e93;
}

.gym-action-bar {
	flex: 1;
	display: flex;
	align-items: center;
	margin-left: 20rpx;
}

.gym-action-value {
	font-size: 22rpx;
	font-weight: 600;
	color: #1a1a1a;
	margin-left: 14rpx;
	width: 90rpx;
	text-align: right;
	flex-shrink: 0;
}

.stats-dark .gym-action-value {
	color: #e5e5e7;
}

.gym-action-caret {
	font-size: 22rpx;
	color: #999;
	margin-left: 6rpx;
	flex-shrink: 0;
	transition: transform 0.2s;
}

.gym-action-caret.open {
	transform: rotate(180deg);
}

.gym-action-chart {
	display: flex;
	flex-direction: column;
	align-items: center;
	margin-top: 16rpx;
}

.gym-chart-caption {
	font-size: 20rpx;
	color: #999;
	margin-bottom: 12rpx;
}

.gym-chart-note {
	font-size: 20rpx;
	color: #999;
	margin-top: 10rpx;
}

.stats-dark .gym-chart-caption,
.stats-dark .gym-chart-note {
	color: #8e8e93;
}

.gym-more {
	text-align: center;
	font-size: 22rpx;
	color: var(--theme-primary-strong);
	padding-top: 14rpx;
}

.stats-dark .gym-more {
	color: var(--theme-primary);
}

.gym-persons {
	display: flex;
	flex-wrap: wrap;
	margin-top: 20rpx;
	padding-top: 20rpx;
	border-top: 1rpx solid #eee;
}

.stats-dark .gym-persons {
	border-top-color: #38383a;
}

.gym-person {
	display: flex;
	align-items: center;
	margin-right: 28rpx;
}

.gym-person-text {
	font-size: 22rpx;
	color: #666;
}

.stats-dark .gym-person-text {
	color: #aeaeb2;
}

/* ====== 空态 ====== */
.empty-text {
	font-size: 24rpx;
	color: #999;
	padding: 20rpx 0;
	display: block;
	text-align: center;
}

.stats-dark .empty-text {
	color: #8e8e93;
}

.empty-card {
	margin: 0 24rpx 20rpx;
	padding: 48rpx 32rpx;
	background: #f8f8f8;
	border-radius: 20rpx;
}

.stats-dark .empty-card {
	background: #2c2c2e;
}
</style>
