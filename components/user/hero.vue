<template>
	<view class="hero">
		<view class="hero-top">
			<view class="avatar">{{ userInitial }}</view>
			<view class="hero-main">
				<text class="hero-name">{{ userName }}</text>
				<view class="hero-sub">
					<text v-if="identityTag" class="chip">{{ identityTag }}</text>
					<text class="hero-meta">{{ bindingText }}</text>
				</view>
			</view>
			<view class="hero-edit" @tap="$emit('edit')">
				<app-icon name="profile" :size="30" :color="themeColor" />
			</view>
		</view>

		<view class="hero-stats">
			<view class="stat">
				<text class="stat-num">{{ stats.monthDays }}</text>
				<text class="stat-label">本月记录</text>
			</view>
			<view class="stat">
				<text class="stat-num">{{ stats.monthEvents }}</text>
				<text class="stat-label">本月事件</text>
			</view>
			<view class="stat">
				<text class="stat-num">{{ stats.streak }}</text>
				<text class="stat-label">连续天数</text>
			</view>
		</view>
	</view>
</template>

<script setup>
import AppIcon from "@/components/common/app-icon/index.vue";

defineProps({
	userName: { type: String, default: "" },
	userInitial: { type: String, default: "" },
	identityTag: { type: String, default: "" },
	bindingText: { type: String, default: "" },
	stats: {
		type: Object,
		default: () => ({ monthDays: 0, monthEvents: 0, streak: 0 }),
	},
	themeColor: { type: String, default: "" },
});

defineEmits(["edit"]);
</script>

<style lang="scss" scoped>
.hero {
	margin: 16rpx 32rpx 36rpx;
	padding: 36rpx 36rpx 0;
	border-radius: 40rpx;
	background: linear-gradient(150deg, var(--u-hero-start) 0%, var(--u-hero-end) 100%);
	border: 2rpx solid var(--u-border);
	box-shadow: var(--u-shadow);
}

.hero-top {
	display: flex;
	align-items: center;
}

.avatar {
	width: 116rpx;
	height: 116rpx;
	border-radius: 50%;
	flex: none;
	background: linear-gradient(135deg, var(--theme-primary) 0%, var(--theme-secondary) 100%);
	color: #fff;
	font-size: 46rpx;
	font-weight: 600;
	display: flex;
	align-items: center;
	justify-content: center;
	box-shadow: 0 12rpx 28rpx var(--theme-ring);
}

.hero-main {
	flex: 1;
	min-width: 0;
	margin-left: 26rpx;
}

.hero-name {
	display: block;
	font-size: 38rpx;
	font-weight: 600;
	line-height: 1.25;
	color: var(--u-text);
}

.hero-sub {
	display: flex;
	align-items: center;
	margin-top: 10rpx;
	min-width: 0;
}

.chip {
	flex: none;
	font-size: 22rpx;
	color: var(--theme-primary-strong);
	background: var(--theme-soft-bg);
	padding: 4rpx 16rpx;
	border-radius: 999rpx;
	max-width: 240rpx;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.user-dark .chip {
	color: var(--theme-primary);
	background: var(--theme-soft-bg-dark);
}

.hero-meta {
	font-size: 23rpx;
	color: var(--u-text2);
	margin-left: 12rpx;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.hero-edit {
	width: 60rpx;
	height: 60rpx;
	border-radius: 50%;
	flex: none;
	margin-left: 16rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	background: var(--theme-soft-bg);
}

.user-dark .hero-edit {
	background: var(--theme-soft-bg-dark);
}

.hero-edit:active {
	opacity: 0.6;
}

.hero-stats {
	display: flex;
	margin: 32rpx -36rpx 0;
	padding: 26rpx 0;
	border-top: 2rpx solid var(--u-line);
}

.stat {
	flex: 1;
	display: flex;
	flex-direction: column;
	align-items: center;
}

.stat + .stat {
	border-left: 2rpx solid var(--u-line);
}

.stat-num {
	font-size: 34rpx;
	font-weight: 600;
	line-height: 1.2;
	color: var(--u-text);
}

.stat-label {
	font-size: 22rpx;
	color: var(--u-text2);
	margin-top: 6rpx;
}
</style>
