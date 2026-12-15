<template>
	<base-sheet :visible="visible" variant="modal" @close="$emit('close')">
		<!-- 标题：日期 + 餐次 -->
		<view class="sheet-head">
			<text class="head-date">{{ weekdayLabel }} · {{ mealName }}</text>
			<text class="head-weekday">{{ dateText }}</text>
		</view>

		<!-- ====== 菜单列表 ====== -->
		<view class="block">
			<view class="block-title">
				<text>菜单</text>
				<text v-if="!dishes.length" class="muted">— 暂无</text>
			</view>
			<view v-if="dishes.length" class="dish-list">
				<view v-for="(dish, i) in dishes" :key="i" class="dish-item">
					<view class="dish-left" @tap="$emit('toggle', i)">
						<view class="dish-check" :class="{ 'dish-check--done': dish.done }">
							<text v-if="dish.done" class="dish-tick">✓</text>
						</view>
						<text class="dish-name" :class="{ 'dish-name--done': dish.done }">{{ dish.name }}</text>
					</view>
					<text class="del-btn" @tap.stop="$emit('remove', i)">x</text>
				</view>
			</view>
		</view>

		<!-- ====== 添加菜品 ====== -->
		<view class="block">
			<view class="block-title">添加</view>
			<sheet-add-bar :visible="visible" variant="modal" placeholder="输入菜名，如 番茄炒蛋"
				@add="$emit('add', $event)" />
		</view>

		<!-- 底部 -->
		<view class="sheet-foot">
			<text v-if="dishes.length" class="foot-link danger" @tap="$emit('clear')">清空全部</text>
			<text class="foot-link" @tap="$emit('close')">关闭</text>
		</view>
	</base-sheet>
</template>

<script setup>
import BaseSheet from "@/components/common/base-sheet/index.vue";
import SheetAddBar from "@/components/common/sheet-add-bar/index.vue";

defineProps({
	visible: { type: Boolean, default: false },
	weekdayLabel: { type: String, default: "" },
	dateText: { type: String, default: "" },
	mealName: { type: String, default: "" },
	dishes: { type: Array, default: () => [] },
});

defineEmits(["close", "toggle", "remove", "add", "clear"]);
</script>

<style lang="scss" scoped>
/* ====== 标题 ====== */
.sheet-head {
	padding: 36rpx 36rpx 20rpx;
}

.head-date {
	font-size: 44rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.modal-dark .head-date {
	color: #e5e5e7;
}

.head-weekday {
	display: block;
	font-size: 26rpx;
	color: #999;
	margin-top: 4rpx;
}

.modal-dark .head-weekday {
	color: #8e8e93;
}

/* ====== 内容块 ====== */
.block {
	padding: 24rpx 36rpx;
	border-top: 1rpx solid #f0f0f0;
}

.modal-dark .block {
	border-top-color: #38383a;
}

.block-title {
	font-size: 26rpx;
	font-weight: 600;
	color: #1a1a1a;
	margin-bottom: 20rpx;
}

.modal-dark .block-title {
	color: #e5e5e7;
}

.muted {
	font-weight: 400;
	color: #999;
}

.modal-dark .muted {
	color: #8e8e93;
}

/* ====== 菜单项 ====== */
.dish-list {
	display: flex;
	flex-direction: column;
}

.dish-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 24rpx;
	background: #f8f8f8;
	border-radius: 16rpx;
	margin-bottom: 10rpx;
}

.dish-item:last-child {
	margin-bottom: 0;
}

.modal-dark .dish-item {
	background: #2c2c2e;
}

.dish-left {
	display: flex;
	align-items: center;
	flex: 1;
	overflow: hidden;
}

.dish-check {
	width: 36rpx;
	height: 36rpx;
	border-radius: 50%;
	border: 2rpx solid #ccc;
	flex-shrink: 0;
	display: flex;
	align-items: center;
	justify-content: center;
}

.dish-check--done {
	background: #1d9e75;
	border-color: #1d9e75;
}

.dish-tick {
	font-size: 24rpx;
	color: #fff;
	line-height: 1;
}

.dish-name {
	font-size: 28rpx;
	font-weight: 500;
	color: #1a1a1a;
	margin-left: 16rpx;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.modal-dark .dish-name {
	color: #e5e5e7;
}

.dish-name--done {
	color: #999;
	text-decoration: line-through;
}

.del-btn {
	font-size: 32rpx;
	color: #ccc;
	padding: 4rpx;
	font-weight: 300;
	flex-shrink: 0;
	margin-left: 14rpx;
}

.modal-dark .del-btn {
	color: #636366;
}

/* ====== 底部 ====== */
.sheet-foot {
	display: flex;
	justify-content: space-between;
	padding: 16rpx 36rpx 0;
}

.foot-link {
	font-size: 26rpx;
	color: #999;
	padding: 10rpx 0;
	font-weight: 500;
}

.modal-dark .foot-link {
	color: #8e8e93;
}

.foot-link.danger {
	color: #ff3b30;
}
</style>
