<template>
	<view class="gym">
		<view v-if="!gymHasAnyData" class="gym-card">
			<text class="gym-empty">本期没有训练记录</text>
		</view>

		<template v-else>
			<!-- 指标卡：人物筛选 + 指标行 -->
			<view class="gym-card">
				<view v-if="personOptions.length > 1" class="gym-chips">
					<view class="gym-chip" :class="{ 'gym-chip--on': gymPersonFilter === 'all' }"
						@tap="gymPersonFilter = 'all'">全部</view>
					<view v-for="person in personOptions" :key="person.id" class="gym-chip"
						:class="{ 'gym-chip--on': gymPersonFilter === person.id }"
						:style="gymPersonFilter === person.id ? { backgroundColor: person.color, borderColor: person.color } : {}"
						@tap="gymPersonFilter = person.id">{{ person.name }}</view>
				</view>

				<view v-if="gymStats.hasData" class="gym-metrics">
					<view class="gym-metric">
						<text class="gym-metric-value">{{ gymStats.trainingDays }}</text>
						<text class="gym-metric-unit">天</text>
					</view>
					<view class="gym-metric">
						<text class="gym-metric-value">{{ gymStats.totalSets }}</text>
						<text class="gym-metric-unit">组</text>
					</view>
					<view class="gym-metric">
						<text class="gym-metric-value">{{ formatVolume(gymStats.totalVolume) }}</text>
					</view>
					<view class="gym-metric">
						<text class="gym-metric-value">{{ gymStats.actionCount }}</text>
						<text class="gym-metric-unit">个动作</text>
					</view>
				</view>
				<text v-else class="gym-empty">本期该人物没有训练记录</text>
			</view>

			<!-- 趋势卡 -->
			<view v-if="gymStats.trend.points.length > 1" class="gym-card">
				<text class="gym-label">{{ gymStats.trend.label }}</text>
				<view class="gym-chart">
					<trend-line-chart :points="gymStats.trend.points" :color="GYM_COLOR" :unit="gymStats.trend.unit"
						:precision="0" :show-value="gymStats.trend.points.length <= 7" :grid-color="GYM_GRID_COLOR"
						:fade-color="GYM_FADE_COLOR" :dark="dark" />
				</view>
			</view>

			<!-- 动作排行 -->
			<view v-if="gymStats.hasData" class="gym-card">
				<view class="gym-head">
					<text class="gym-label">动作排行</text>
					<text class="gym-hint">按{{ gymStats.hasVolume ? "训练容量" : "组数" }}</text>
				</view>

				<view class="gym-actions">
					<view v-for="item in visibleActions" :key="item.name" class="gym-action"
						@tap="toggleActionTrend(item)">
						<view class="gym-action-row">
							<view class="gym-action-main">
								<text class="gym-action-name">{{ item.name }}</text>
								<text class="gym-action-meta">{{ item.metaText }}</text>
							</view>
							<view class="gym-track">
								<view class="gym-fill"
									:style="{ width: item.barPercent + '%', backgroundColor: GYM_COLOR }"></view>
							</view>
							<text class="gym-action-value">{{ item.valueText }}</text>
							<text v-if="item.e1rmPoints.length > 1" class="gym-caret"
								:class="{ 'gym-caret--open': expandedAction === item.name }">▾</text>
						</view>

						<view v-if="expandedAction === item.name" class="gym-action-chart">
							<text class="gym-caption">估算 1RM 趋势 · Epley 公式</text>
							<trend-line-chart :points="item.e1rmPoints" :color="GYM_COLOR" unit="kg"
								:show-value="item.e1rmPoints.length <= 7" :grid-color="GYM_GRID_COLOR"
								:fade-color="GYM_FADE_COLOR" :dark="dark" />
							<text v-if="item.hasHighReps" class="gym-caption">
								含超过 12 次的记录，估算值偏差较大
							</text>
						</view>
					</view>
				</view>

				<view v-if="gymStats.rankedActions.length > GYM_TOP_N" class="gym-more"
					@tap="showAllActions = !showAllActions">
					<text>{{ showAllActions ? "收起" : `展开全部 ${gymStats.rankedActions.length} 个动作` }}</text>
				</view>
			</view>
		</template>
	</view>
</template>

<script setup>
/**
 * 运动视图：指标行 + 容量趋势 + 动作排行（可展开 1RM 趋势）。
 *
 * 人物筛选只在本期有多人训练时出现；卡片可见性只看周期内是否有健身数据，
 * 与人物筛选解耦——即使筛选值异常导致子集为空，也保留 chips 让用户切回去。
 */
import { ref, computed, watch } from "vue";
import { normalizePersonId } from "@/utils/person-id.js";
import { buildGymStats } from "@/selectors/stats.js";
import {
	formatVolume,
	formatGymDuration,
	formatGymDistance,
} from "@/utils/exercise.js";
import TrendLineChart from "@/components/common/trend-line-chart/index.vue";

/* ---- 图表配色与展示配置（仅本组件使用） ---- */
const GYM_COLOR = "#4CAF50";
const GYM_GRID_COLOR = "rgba(76, 175, 80, 0.25)";
const GYM_FADE_COLOR = "rgba(76, 175, 80, 0.5)";
const GYM_TOP_N = 5;

function formatWeightNumber(value) {
	return String(Number(Number(value).toFixed(2)));
}

/** 动作副文案：负重的按次数组展示最大重量，有氧 / 计时动作展示累计时长与距离 */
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

/** 把纯聚合结果装饰成组件展示模型（文案 / 排行条宽度仅在视图层生成） */
function decorateGymStats(raw) {
	const useVolume = raw.hasVolume;
	const maxSortValue = raw.rankedActions.length
		? Math.max(...raw.rankedActions.map((item) => item.sortValue))
		: 0;
	return {
		...raw,
		trend: {
			label: `${raw.trend.metric === "volume" ? "容量趋势" : "组数趋势"}${
				raw.trend.bucket === "week" ? " · 按周" : ""
			}`,
			unit: raw.trend.metric === "volume" ? "kg" : "组",
			points: raw.trend.points,
		},
		rankedActions: raw.rankedActions.map((item) => ({
			...item,
			metaText: buildGymActionMeta(item),
			valueText:
				useVolume && item.volume > 0
					? formatVolume(item.volume)
					: item.hasRepsSets || item.duration <= 0
						? `${item.sets}组`
						: formatGymDuration(item.duration),
			barPercent:
				maxSortValue > 0
					? Math.max(Math.round((item.sortValue / maxSortValue) * 100), 4)
					: 0,
		})),
	};
}

const props = defineProps({
	events: { type: Array, default: () => [] },
	persons: { type: Array, default: () => [] },
	periodId: { type: String, default: "week" },
	dark: { type: Boolean, default: false },
});

const expandedAction = ref("");
const showAllActions = ref(false);
const gymPersonFilter = ref("all");

// 周期切换后展开状态不再对应，回到收纳态避免展示错位
watch(
	() => props.periodId,
	() => {
		expandedAction.value = "";
		showAllActions.value = false;
		gymPersonFilter.value = "all";
	},
);

const periodGymEvents = computed(() =>
	props.events.filter((event) => event.source === "gym"),
);

const gymHasAnyData = computed(() => periodGymEvents.value.length > 0);

const selectedEvents = computed(() => {
	if (gymPersonFilter.value === "all") return periodGymEvents.value;
	// normalizePersonId 可能返回数字 id，而筛选值来自字符串化的 chip id，
	// 必须统一按字符串比较，否则会筛选出空集
	const target = String(gymPersonFilter.value);
	return periodGymEvents.value.filter(
		(event) =>
			String(normalizePersonId(event.person || "both", props.persons)) === target,
	);
});

const rawGymStats = computed(() =>
	buildGymStats(selectedEvents.value, props.persons, props.periodId),
);
const gymStats = computed(() => decorateGymStats(rawGymStats.value));

// 筛选 chips 始终基于该周期全部人物，切换筛选时不收缩选项
const personOptions = computed(
	() =>
		buildGymStats(periodGymEvents.value, props.persons, props.periodId)
			.personSummaries,
);

watch(personOptions, (options) => {
	if (
		gymPersonFilter.value !== "all" &&
		!options.some((person) => person.id === gymPersonFilter.value)
	) {
		gymPersonFilter.value = "all";
	}
});

const visibleActions = computed(() =>
	showAllActions.value
		? gymStats.value.rankedActions
		: gymStats.value.rankedActions.slice(0, GYM_TOP_N),
);

function toggleActionTrend(item) {
	if (item.e1rmPoints.length <= 1) return;
	expandedAction.value = expandedAction.value === item.name ? "" : item.name;
}
</script>

<style lang="scss" scoped>
.gym-card {
	background: var(--stats-card);
	border-radius: 44rpx;
	box-shadow: var(--stats-card-shadow);
	padding: 32rpx;
	margin-bottom: 28rpx;
}

.gym-label {
	font-size: 24rpx;
	color: var(--stats-text-3);
}

.gym-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 8rpx;
}

.gym-hint {
	font-size: 22rpx;
	color: var(--stats-text-3);
}

.gym-empty {
	display: block;
	text-align: center;
	font-size: 26rpx;
	color: var(--stats-text-3);
	padding: 60rpx 0 20rpx;
}

/* ---- 人物筛选 ---- */
.gym-chips {
	display: flex;
	margin-bottom: 24rpx;
}

.gym-chip {
	flex-shrink: 0;
	font-size: 24rpx;
	padding: 10rpx 28rpx;
	border-radius: 999rpx;
	background: var(--stats-chip);
	border: 2rpx solid var(--stats-chip-line);
	color: var(--stats-text-2);
	margin-right: 16rpx;
}

/* 选中态用纯色背景，人物 chip 才能用内联的人物色直接覆盖 */
.gym-chip--on {
	background: var(--theme-primary);
	border-color: var(--theme-primary);
	color: #fff;
	font-weight: 600;
}

/* ---- 指标行 ---- */
.gym-metrics {
	display: flex;
	flex-wrap: wrap;
}

.gym-metric {
	margin-right: 40rpx;
}

.gym-metric-value {
	font-size: 36rpx;
	font-weight: 700;
	color: var(--stats-text-1);
}

.gym-metric-unit {
	font-size: 24rpx;
	color: var(--stats-text-3);
	margin-left: 6rpx;
}

/* ---- 趋势 ---- */
.gym-chart {
	display: flex;
	justify-content: center;
	margin-top: 16rpx;
}

/* ---- 动作排行 ---- */
.gym-action {
	padding: 22rpx 0;
	border-top: 2rpx solid var(--stats-line);
}

.gym-action:first-child {
	border-top: none;
}

.gym-action-row {
	display: flex;
	align-items: center;
}

.gym-action-main {
	width: 160rpx;
	flex-shrink: 0;
}

.gym-action-name {
	display: block;
	font-size: 28rpx;
	color: var(--stats-text-1);
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.gym-action-meta {
	display: block;
	font-size: 22rpx;
	color: var(--stats-text-3);
	margin-top: 4rpx;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.gym-track {
	flex: 1;
	height: 12rpx;
	border-radius: 6rpx;
	background: var(--stats-track);
	overflow: hidden;
	margin-left: 20rpx;
}

.gym-fill {
	height: 100%;
	border-radius: 6rpx;
}

.gym-action-value {
	width: 92rpx;
	flex-shrink: 0;
	text-align: right;
	font-size: 26rpx;
	font-weight: 700;
	color: var(--stats-text-1);
	margin-left: 16rpx;
}

.gym-caret {
	width: 24rpx;
	flex-shrink: 0;
	text-align: right;
	font-size: 22rpx;
	color: var(--stats-text-3);
	transition: transform 0.2s;
}

.gym-caret--open {
	transform: rotate(180deg);
}

.gym-action-chart {
	display: flex;
	flex-direction: column;
	align-items: center;
	margin-top: 20rpx;
}

.gym-caption {
	font-size: 22rpx;
	color: var(--stats-text-3);
	margin: 12rpx 0;
}

.gym-more {
	text-align: center;
	font-size: 24rpx;
	color: var(--stats-ghost-text);
	padding-top: 24rpx;
	border-top: 2rpx solid var(--stats-line);
}
</style>
