<template>
	<view class="card body-card" @tap="$emit('open')">
		<view class="card-head">
			<text class="card-title">身体数据</text>
			<text class="card-link">查看趋势 ›</text>
		</view>

		<view v-if="latestBody" class="body-main">
			<view class="metrics">
				<view class="metric">
					<view class="metric-value">
						<text class="metric-num">{{ formatBodyNumber(latestBody.weight_kg, "—") }}</text>
						<text v-if="hasNumber(latestBody.weight_kg)" class="metric-unit">kg</text>
					</view>
					<text class="metric-label">体重</text>
				</view>
				<view class="metric">
					<view class="metric-value">
						<text class="metric-num">{{ formatBodyNumber(latestBody.body_fat_pct, "—") }}</text>
						<text v-if="hasNumber(latestBody.body_fat_pct)" class="metric-unit">%</text>
					</view>
					<text class="metric-label">体脂率</text>
				</view>
				<view class="metric">
					<view class="metric-value">
						<text class="metric-num">{{ formatBodyNumber(latestBody.bmi, "—") }}</text>
					</view>
					<text class="metric-label">BMI</text>
				</view>
			</view>

			<view v-if="weightTrend.length" class="spark">
				<view v-for="(bar, index) in weightTrend" :key="index" class="spark-bar"
					:class="{ 'spark-bar--last': bar.last }" :style="{ height: bar.height + '%' }"></view>
			</view>

			<view class="body-foot">
				<text class="body-date">最近记录 {{ latestBody.date }}</text>
				<text v-if="weightDelta" class="body-delta">{{ weightDelta }}</text>
			</view>
		</view>

		<view v-else class="body-empty">
			<view class="body-empty-text">
				<text class="body-empty-title">还没有身体记录</text>
				<text class="body-empty-desc">记录体重、体脂、腰围，用来看变化趋势</text>
			</view>
			<text class="body-empty-action">去记录 ›</text>
		</view>
	</view>
</template>

<script setup>
import { computed } from "vue";
import {
	isBodyNumber as hasNumber,
	formatBodyNumber,
	buildWeightTrendBars,
	buildWeightDeltaText,
} from "@/selectors/body-stats.js";

const props = defineProps({
	records: { type: Array, default: () => [] },
});

defineEmits(["open"]);

const latestBody = computed(() =>
	props.records.length ? props.records[props.records.length - 1] : null,
);
// 柱状条与一周变化文案统一由 selectors/body-stats.js 计算
const weightTrend = computed(() => buildWeightTrendBars(props.records));
const weightDelta = computed(() => buildWeightDeltaText(props.records));
</script>

<style lang="scss" scoped>
@import "./section.scss";

/* ====== 身体数据 ====== */
.body-card {
	padding: 32rpx 32rpx 24rpx;
}

.body-card:active {
	opacity: 0.75;
}

.card-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.card-title {
	font-size: 28rpx;
	font-weight: 600;
	color: var(--u-text);
}

.card-link {
	font-size: 24rpx;
	color: var(--theme-primary-strong);
}

.user-dark .card-link {
	color: var(--theme-primary);
}

.metrics {
	display: flex;
	margin-top: 26rpx;
}

.metric {
	flex: 1;
	display: flex;
	flex-direction: column;
}

.metric-value {
	display: flex;
	align-items: flex-end;
}

.metric-num {
	font-size: 42rpx;
	font-weight: 600;
	line-height: 1.1;
	color: var(--u-text);
}

.metric-unit {
	font-size: 22rpx;
	color: var(--u-text2);
	margin-left: 4rpx;
	margin-bottom: 4rpx;
}

.metric-label {
	font-size: 22rpx;
	color: var(--u-text2);
	margin-top: 8rpx;
}

.spark {
	display: flex;
	align-items: flex-end;
	height: 56rpx;
	margin-top: 22rpx;
}

.spark-bar {
	flex: 1;
	margin-right: 6rpx;
	border-radius: 4rpx 4rpx 2rpx 2rpx;
	background: var(--theme-soft-bg);
}

.user-dark .spark-bar {
	background: var(--theme-soft-bg-dark);
}

.spark-bar:last-child {
	margin-right: 0;
}

.spark-bar--last {
	background: var(--theme-primary);
}

.body-foot {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-top: 20rpx;
	padding-top: 18rpx;
	border-top: 2rpx solid var(--u-line);
}

.body-date {
	font-size: 23rpx;
	color: var(--u-text2);
}

.body-delta {
	font-size: 23rpx;
	color: var(--u-text2);
}

.body-empty {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 20rpx 0 8rpx;
}

.body-empty-text {
	flex: 1;
	min-width: 0;
}

.body-empty-title {
	display: block;
	font-size: 28rpx;
	font-weight: 500;
	color: var(--u-text);
}

.body-empty-desc {
	display: block;
	margin-top: 8rpx;
	font-size: 23rpx;
	color: var(--u-text2);
	line-height: 1.5;
}

.body-empty-action {
	flex: none;
	margin-left: 16rpx;
	font-size: 24rpx;
	color: var(--theme-primary-strong);
}

.user-dark .body-empty-action {
	color: var(--theme-primary);
}
</style>
