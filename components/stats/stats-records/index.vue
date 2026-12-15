<template>
	<view class="rec">
		<view class="rec-card">
			<view v-if="!matrix.rows.length" class="rec-empty">本期暂无记录</view>

			<view v-else class="rec-matrix">
				<view class="rec-row rec-row--head">
					<text class="rec-cell rec-cell--type">类别</text>
					<text v-for="col in matrix.columns" :key="col.id" class="rec-cell rec-cell--head">{{ col.name }}</text>
				</view>

				<view v-for="row in matrix.rows" :key="row.id" class="rec-row">
					<text class="rec-cell rec-cell--type">{{ row.name }}</text>
					<text v-for="(value, index) in row.cells" :key="index" class="rec-cell"
						:class="{ 'rec-cell--zero': value === 0 }">{{ value }}</text>
				</view>

				<view class="rec-row rec-row--foot">
					<text class="rec-cell rec-cell--type">合计</text>
					<text v-for="(value, index) in matrix.totals" :key="index" class="rec-cell">{{ value }}</text>
				</view>
			</view>
		</view>

		<text v-if="matrix.rows.length" class="rec-note">共 {{ matrix.grandTotal }} 条记录</text>
	</view>
</template>

<script setup>
/**
 * 记录视图：类别 × 人物矩阵。
 * 行是类别、列是人物，横向直接对比两人差异；0 值弱化展示，不占视觉重量。
 */
import { computed } from "vue";
import { buildRecordsMatrix } from "@/selectors/stats.js";

const props = defineProps({
	events: { type: Array, default: () => [] },
	persons: { type: Array, default: () => [] },
});

const matrix = computed(() =>
	buildRecordsMatrix(props.events, props.persons),
);
</script>

<style lang="scss" scoped>
.rec-card {
	background: var(--stats-card);
	border-radius: 44rpx;
	box-shadow: var(--stats-card-shadow);
	padding: 32rpx;
}

.rec-empty {
	text-align: center;
	font-size: 26rpx;
	color: var(--stats-text-3);
	padding: 60rpx 0 20rpx;
}

.rec-row {
	display: flex;
	align-items: center;
	padding: 22rpx 0;
	border-top: 2rpx solid var(--stats-line);
}

.rec-row--head {
	padding-top: 0;
	border-top: none;
}

.rec-row--foot {
	padding-bottom: 0;
}

.rec-cell {
	flex: 1;
	min-width: 0;
	text-align: right;
	font-size: 28rpx;
	color: var(--stats-text-1);
}

/* 类别列按内容宽度占位，数值列等分剩余空间 */
.rec-cell--type {
	flex: 0 0 180rpx;
	text-align: left;
}

.rec-cell--head {
	font-size: 24rpx;
	color: var(--stats-text-3);
}

.rec-row--foot .rec-cell {
	font-size: 24rpx;
	color: var(--stats-text-3);
}

.rec-cell--zero {
	color: var(--stats-text-3);
}

.rec-note {
	display: block;
	text-align: center;
	font-size: 24rpx;
	color: var(--stats-text-3);
	margin-top: 56rpx;
}
</style>
