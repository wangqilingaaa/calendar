<template>
	<view class="body">
		<view v-if="!bodyStats.hasData" class="body-card">
			<text class="body-empty">本期没有身体记录</text>
		</view>

		<template v-else>
			<!-- 最新记录：三项核心指标 -->
			<view class="body-card">
				<view class="summary-head">
					<text class="summary-title">最新记录</text>
					<text v-if="bodyStats.latest.dateLabel" class="summary-date">{{ bodyStats.latest.dateLabel }}</text>
				</view>
				<view class="body-metrics">
					<view class="body-metric">
						<view class="metric-value">
							<text class="metric-num" :class="{ 'metric-num--missing': !bodyStats.latest.hasWeight }">{{ bodyStats.latest.weightNum }}</text>
							<text v-if="bodyStats.latest.hasWeight" class="metric-unit">kg</text>
						</view>
						<text class="metric-label">体重</text>
					</view>
					<view class="body-metric">
						<view class="metric-value">
							<text class="metric-num" :class="{ 'metric-num--missing': !bodyStats.latest.hasFat }">{{ bodyStats.latest.fatNum }}</text>
							<text v-if="bodyStats.latest.hasFat" class="metric-unit">%</text>
						</view>
						<text class="metric-label">体脂率</text>
					</view>
					<view class="body-metric">
						<view class="metric-value">
							<text class="metric-num" :class="{ 'metric-num--missing': !bodyStats.latest.hasBmi }">{{ bodyStats.latest.bmiText }}</text>
						</view>
						<text class="metric-label">BMI</text>
					</view>
				</view>
			</view>

			<view v-if="bodyStats.trendOptions.length" class="body-card">
				<view class="trend-head">
					<text class="trend-title">趋势</text>
					<text class="trend-hint">{{ trendCountText }}</text>
				</view>

				<!-- 指标 chips：横向单行滚动；超过 4 个（最多 9 个）时左右滑动查看，不换行占高度 -->
				<scroll-view class="body-chips" scroll-x :show-scrollbar="false">
					<view class="body-chips-inner">
						<view v-for="option in bodyStats.trendOptions" :key="option.key" class="body-chip"
							:class="{ 'body-chip--on': bodyStats.activeMetric.key === option.key }"
							@tap="bodyMetricKey = option.key">
							<view class="body-chip-dot"
								:style="{ backgroundColor: bodyStats.activeMetric.key === option.key ? '#fff' : option.color }">
							</view>
							<text>{{ option.label }}</text>
						</view>
					</view>
				</scroll-view>

				<view class="body-chart">
					<trend-line-chart :points="bodyStats.trendPoints" :color="bodyStats.activeMetric.color"
						:unit="bodyStats.activeMetric.unit" label-mode="latest" :dark="dark" />
				</view>
			</view>

			<text class="body-note">仅自己可见</text>
		</template>
	</view>
</template>

<script setup>
/**
 * 身体数据视图：最新三项指标 + 指标趋势。
 * 身体测量只跟当前账号走，不参与绑定同步，所以底部标注「仅自己可见」。
 */
import { ref, computed } from "vue";
import { buildBodyStats } from "@/selectors/body-stats.js";
import TrendLineChart from "@/components/common/trend-line-chart/index.vue";

const props = defineProps({
	records: { type: Array, default: () => [] },
	dark: { type: Boolean, default: false },
});

const bodyMetricKey = ref("weight_kg");

const bodyStats = computed(() =>
	buildBodyStats(props.records, bodyMetricKey.value),
);

// 当前指标的趋势点数；超过 30 条时明确写「近 N 条」，避免和总记录数混淆
const trendCountText = computed(() => {
	const shown = bodyStats.value.trendPoints.length;
	if (bodyStats.value.count > shown && shown >= 30) return `近 ${shown} 条`;
	return `${shown} 条记录`;
});
</script>

<style lang="scss" scoped>
.body-card {
	background: var(--stats-card);
	border-radius: 44rpx;
	box-shadow: var(--stats-card-shadow);
	padding: 32rpx;
	margin-bottom: 28rpx;
}

.body-empty {
	display: block;
	text-align: center;
	font-size: 26rpx;
	color: var(--stats-text-3);
	padding: 60rpx 0 20rpx;
}

/* ====== 最新记录 ====== */
.summary-head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	margin-bottom: 24rpx;
}

.summary-title {
	font-size: 24rpx;
	font-weight: 600;
	letter-spacing: 2rpx;
	color: var(--stats-text-3);
}

.summary-date {
	font-size: 24rpx;
	color: var(--stats-text-3);
}

.body-metrics {
	display: flex;
	align-items: stretch;
}

.body-metric {
	flex: 1;
	min-width: 0;
	padding-right: 24rpx;
}

.body-metric + .body-metric {
	padding-left: 32rpx;
	border-left: 2rpx solid var(--stats-line);
}

.body-metric:last-child {
	padding-right: 0;
}

.metric-value {
	display: flex;
	align-items: baseline;
	line-height: 1.1;
}

.metric-num {
	font-size: 52rpx;
	font-weight: 700;
	letter-spacing: -1rpx;
	color: var(--stats-text-1);
	font-variant-numeric: tabular-nums;
}

.metric-num--missing {
	color: var(--stats-text-3);
	font-weight: 600;
}

.metric-unit {
	font-size: 24rpx;
	font-weight: 500;
	color: var(--stats-text-3);
	margin-left: 6rpx;
}

.metric-label {
	display: block;
	font-size: 24rpx;
	color: var(--stats-text-2);
	margin-top: 12rpx;
}

/* ====== 趋势 ====== */
.trend-head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	margin-bottom: 24rpx;
}

.trend-title {
	font-size: 28rpx;
	font-weight: 700;
	color: var(--stats-text-1);
}

.trend-hint {
	font-size: 24rpx;
	color: var(--stats-text-3);
}

/* 横向滚动：外层只负责裁切滚动，内层 inline-flex 保证 H5 / App / 小程序都不换行 */
.body-chips {
	display: block;
	width: 100%;
	white-space: nowrap;
	margin-bottom: 32rpx;
}

.body-chips-inner {
	display: inline-flex;
	align-items: center;
	padding: 4rpx;
}

.body-chip {
	display: inline-flex;
	align-items: center;
	flex-shrink: 0;
	font-size: 26rpx;
	font-weight: 500;
	line-height: 1.2;
	padding: 14rpx 28rpx;
	border-radius: 999rpx;
	background: var(--stats-chip);
	border: 2rpx solid var(--stats-chip-line);
	color: var(--stats-text-2);
	margin-right: 16rpx;
}

.body-chip:last-child {
	margin-right: 0;
}

.body-chip-dot {
	width: 12rpx;
	height: 12rpx;
	border-radius: 50%;
	margin-right: 10rpx;
	flex-shrink: 0;
}

.body-chip--on {
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	border-color: transparent;
	color: #fff;
	font-weight: 600;
	box-shadow: 0 8rpx 24rpx var(--theme-ring);
}

.body-chart {
	display: flex;
	justify-content: center;
}

.body-note {
	display: block;
	text-align: center;
	font-size: 24rpx;
	color: var(--stats-text-3);
	margin-top: 56rpx;
}
</style>
