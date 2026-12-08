<template>
	<view class="body">
		<view v-if="!bodyStats.hasData" class="body-card">
			<text class="body-empty">本期没有身体记录</text>
		</view>

		<template v-else>
			<view class="body-card">
				<view class="body-metrics">
					<view class="body-metric">
						<text class="body-metric-value">{{ bodyStats.latest.weightText }}</text>
						<text class="body-metric-label">体重</text>
					</view>
					<view class="body-metric">
						<text class="body-metric-value">{{ bodyStats.latest.fatText }}</text>
						<text class="body-metric-label">体脂率</text>
					</view>
					<view class="body-metric">
						<text class="body-metric-value">{{ bodyStats.latest.bmiText }}</text>
						<text class="body-metric-label">BMI</text>
					</view>
				</view>
			</view>

			<view v-if="bodyStats.trendOptions.length" class="body-card">
				<!-- 指标 chips 横向单行滚动，避免换行占掉三行高度 -->
				<scroll-view class="body-chips" scroll-x enable-flex>
					<view v-for="option in bodyStats.trendOptions" :key="option.key" class="body-chip"
						:class="{ 'body-chip--on': bodyStats.activeMetric.key === option.key }"
						@tap="bodyMetricKey = option.key">{{ option.label }}</view>
				</scroll-view>

				<view class="body-chart">
					<trend-line-chart :points="bodyStats.trendPoints" :color="bodyStats.activeMetric.color"
						:unit="bodyStats.activeMetric.unit" :dark="dark" />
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
import { buildBodyStats } from "@/store/stats.js";
import TrendLineChart from "@/components/trend-line-chart/index.vue";

const props = defineProps({
	records: { type: Array, default: () => [] },
	dark: { type: Boolean, default: false },
});

const bodyMetricKey = ref("weight_kg");

const bodyStats = computed(() =>
	buildBodyStats(props.records, bodyMetricKey.value),
);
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

.body-metrics {
	display: flex;
}

.body-metric {
	margin-right: 48rpx;
}

.body-metric-value {
	display: block;
	font-size: 36rpx;
	font-weight: 700;
	color: var(--stats-text-1);
	line-height: 1.2;
}

.body-metric-label {
	display: block;
	font-size: 22rpx;
	color: var(--stats-text-3);
	margin-top: 6rpx;
}

.body-chips {
	display: flex;
	white-space: nowrap;
	margin-bottom: 24rpx;
}

.body-chip {
	flex-shrink: 0;
	font-size: 24rpx;
	padding: 10rpx 28rpx;
	border-radius: 999rpx;
	background: var(--stats-chip);
	border: 2rpx solid var(--stats-chip-line);
	color: var(--stats-text-2);
	margin-right: 16rpx;
}

.body-chip--on {
	background: var(--theme-primary);
	border-color: var(--theme-primary);
	color: #fff;
	font-weight: 600;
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
