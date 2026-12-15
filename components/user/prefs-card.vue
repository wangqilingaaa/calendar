<template>
	<text class="group-title">偏好</text>
	<view class="card">
		<view class="row" @tap="$emit('toggle-theme')">
			<view class="row-icon">
				<app-icon name="theme" :size="38" :color="themeColor" />
			</view>
			<text class="row-label">深色模式</text>
			<view class="switch" :class="{ 'switch--on': isDark }">
				<view class="switch-knob"></view>
			</view>
		</view>
		<view class="row-divider"></view>

		<view class="row" @tap="$emit('open-meal')">
			<view class="row-icon">
				<app-icon name="meal" :size="38" :color="themeColor" />
			</view>
			<text class="row-label">本周餐计划</text>
			<text class="row-arrow">›</text>
		</view>
	</view>
</template>

<script setup>
import AppIcon from "@/components/common/app-icon/index.vue";

defineProps({
	isDark: { type: Boolean, default: false },
	themeColor: { type: String, default: "" },
});

defineEmits(["toggle-theme", "open-meal"]);
</script>

<style lang="scss" scoped>
@import "./section.scss";

/* ====== 深色模式开关 ====== */
.switch {
	width: 88rpx;
	height: 52rpx;
	border-radius: 26rpx;
	flex: none;
	position: relative;
	background: var(--u-track);
	transition: background-color 0.2s;
}

.switch--on {
	background: var(--theme-primary);
}

.switch-knob {
	position: absolute;
	top: 4rpx;
	left: 4rpx;
	width: 44rpx;
	height: 44rpx;
	border-radius: 50%;
	background: #fff;
	box-shadow: 0 2rpx 6rpx rgba(0, 0, 0, 0.18);
	transition: transform 0.2s;
}

.switch--on .switch-knob {
	transform: translateX(36rpx);
}
</style>
