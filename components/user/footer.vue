<template>
	<!-- ====== 退出登录（降权为一行文字） ====== -->
	<view class="logout" @tap="$emit('logout')">
		<text>退出登录</text>
	</view>
	<text class="version">王无敌的每日记录 · v{{ version }}</text>
	<!-- 手动检查更新：App 端真实请求；小程序 / H5 无热更新能力，点击直接提示已是最新 -->
	<text class="check-update" :class="{ 'check-update--busy': checkingUpdate }" @tap="handleCheckUpdate">
		{{ checkingUpdate ? "检查中…" : "检查更新" }}
	</text>
</template>

<script setup>
import { ref } from "vue";
import { manualCheckUpdate } from "@/store/app-update.js";

defineProps({
	version: { type: String, default: "" },
});

defineEmits(["logout"]);

/** 手动检查更新进行中，用于禁用重复点击 */
const checkingUpdate = ref(false);

/**
 * 手动检查更新。
 * 必须强制检查：自动检查有 30 分钟节流和「连续失败 2 次跳过」的保护，
 * 用户主动点的时候应该真的发一次请求，否则会出现「点了没反应」的观感。
 */
async function handleCheckUpdate() {
	if (checkingUpdate.value) return;
	checkingUpdate.value = true;
	try {
		const result = await manualCheckUpdate();
		// 有更新时交给更新弹窗处理，这里不叠加 toast
		if (result.hasUpdate) return;
		if (result.failed) {
			uni.showToast({ title: "检查失败，请稍后重试", icon: "none" });
			return;
		}
		// 小程序 / H5 没有 wgt 热更新能力，统一按「已是最新」反馈，不暴露内部差异
		uni.showToast({ title: "已是最新版本", icon: "none" });
	} finally {
		checkingUpdate.value = false;
	}
}
</script>

<style lang="scss" scoped>
/* ====== 退出 & 版本 ====== */
.logout {
	margin: 8rpx 32rpx 0;
	height: 104rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 30rpx;
	color: #ff3b30;
	background: var(--u-card);
	border: 2rpx solid var(--u-border);
	border-radius: 32rpx;
	box-shadow: var(--u-shadow);
}

.user-dark .logout {
	color: #ff6b6b;
}

.logout:active {
	opacity: 0.65;
}

.version {
	display: block;
	margin-top: 28rpx;
	text-align: center;
	font-size: 22rpx;
	color: var(--u-text3);
}

/* 检查更新：保持小字、不加边框，避免在页面底部堆出视觉重量 */
.check-update {
	display: block;
	margin-top: 10rpx;
	text-align: center;
	font-size: 22rpx;
	color: var(--theme-primary);
}

.check-update--busy {
	color: var(--u-text3);
}

.check-update:active {
	opacity: 0.6;
}
</style>
