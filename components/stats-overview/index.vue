<template>
	<view class="ov">
		<view class="ov-card">
			<view class="ov-big-row">
				<view class="ov-big">
					<text class="ov-label">活跃天</text>
					<text class="ov-num">{{ data.activeDays }}</text>
				</view>
				<view class="ov-big">
					<text class="ov-label">记录</text>
					<text class="ov-num">{{ data.total }}</text>
				</view>
			</view>
		</view>

		<view class="ov-card">
			<text class="ov-label">谁记得多</text>
			<view v-if="data.personBars.length" class="ov-bars">
				<view v-for="person in data.personBars" :key="person.id" class="ov-bar-row">
					<view class="ov-dot" :style="{ backgroundColor: person.color }"></view>
					<text class="ov-bar-name">{{ person.name }}</text>
					<view class="ov-track">
						<view class="ov-fill"
							:style="{ width: person.percent + '%', backgroundColor: person.color }"></view>
					</view>
					<text class="ov-bar-val">{{ person.total }}</text>
				</view>
			</view>
			<text v-else class="ov-empty">本期暂无记录</text>
		</view>
	</view>
</template>

<script setup>
/**
 * 概览视图：活跃天 + 记录数 + 人物对比。
 * 只保留两个数字，统计类明细交给「记录」视图，避免首页堆元素。
 */
defineProps({
	data: {
		type: Object,
		default: () => ({ activeDays: 0, total: 0, personBars: [] }),
	},
});
</script>

<style lang="scss" scoped>
.ov-card {
	background: var(--stats-card);
	border-radius: 44rpx;
	box-shadow: var(--stats-card-shadow);
	padding: 36rpx 32rpx;
	margin-bottom: 28rpx;
}

.ov-big-row {
	display: flex;
}

.ov-big {
	margin-right: 80rpx;
}

.ov-label {
	display: block;
	font-size: 24rpx;
	color: var(--stats-text-3);
	margin-bottom: 6rpx;
}

.ov-num {
	display: block;
	font-size: 52rpx;
	font-weight: 800;
	line-height: 1.15;
	color: var(--stats-text-1);
}

.ov-bars {
	margin-top: 20rpx;
}

.ov-bar-row {
	display: flex;
	align-items: center;
	margin-bottom: 24rpx;
}

.ov-bar-row:last-child {
	margin-bottom: 0;
}

.ov-dot {
	width: 16rpx;
	height: 16rpx;
	border-radius: 50%;
	flex-shrink: 0;
	margin-right: 20rpx;
}

.ov-bar-name {
	width: 68rpx;
	flex-shrink: 0;
	font-size: 28rpx;
	color: var(--stats-text-1);
}

.ov-track {
	flex: 1;
	height: 12rpx;
	border-radius: 6rpx;
	background: var(--stats-track);
	overflow: hidden;
}

.ov-fill {
	height: 100%;
	border-radius: 6rpx;
}

.ov-bar-val {
	width: 56rpx;
	flex-shrink: 0;
	text-align: right;
	font-size: 28rpx;
	font-weight: 700;
	color: var(--stats-text-1);
}

.ov-empty {
	display: block;
	text-align: center;
	font-size: 26rpx;
	color: var(--stats-text-3);
	padding: 60rpx 0 20rpx;
}
</style>
