<template>
	<view v-if="visible" class="update-mask" @tap="onMaskTap">
		<view class="update-card" @tap.stop>
			<view class="update-head">
				<text class="update-title">发现新版本</text>
				<text class="update-meta">v{{ info.version_name }}{{ sizeText ? " · " + sizeText : "" }}</text>
			</view>

			<scroll-view v-if="info.release_note" class="update-note" scroll-y>
				<text class="update-note-text">{{ info.release_note }}</text>
			</scroll-view>
			<text v-else class="update-note-empty">本次更新包含体验优化与问题修复</text>

			<view v-if="busy" class="update-progress">
				<view class="update-progress-track">
					<view class="update-progress-bar" :style="{ width: progressWidth }"></view>
				</view>
				<text class="update-progress-text">{{ actionText }}</text>
			</view>

			<text v-if="updateState.error" class="update-error">{{ updateState.error }}</text>

			<view class="update-actions">
				<view v-if="!isForced" class="update-btn update-btn--ghost" @tap="onLater">稍后</view>
				<view
					class="update-btn update-btn--primary"
					:class="{ 'update-btn--disabled': busy }"
					@tap="onUpdate"
				>
					{{ busy ? actionText : "立即更新" }}
				</view>
			</view>
		</view>
	</view>
</template>

<script setup>
import { computed, ref, onMounted } from "vue";
import {
	updateState,
	downloadAndInstall,
	postponeUpdate,
} from "@/utils/app-update.js";

/**
 * 本组件所在页面的路由，用于保证弹窗单例。
 * 首页与「我的」页都会挂这个组件，若不区分就会同时渲染两层遮罩。
 */
const myRoute = ref("");

onMounted(() => {
	try {
		const pages = getCurrentPages();
		const top = pages[pages.length - 1];
		myRoute.value = top && top.route ? top.route : "";
	} catch (_) {
		myRoute.value = "";
	}
});

/** 是否展示：有更新、未选择稍后，且当前页是本组件所在页 */
const visible = computed(() => {
	if (!updateState.hasUpdate || updateState.postponed) return false;
	// 取不到路由时退化为正常显示，宁可多显示一次也别该弹的时候不弹
	if (!myRoute.value) return true;
	return updateState.activePage === myRoute.value;
});

/** 强制更新时隐藏「稍后」并禁止点遮罩关闭 */
const isForced = computed(() => !!(updateState.info && updateState.info.force));

/** 下载或安装中，按钮置为不可重复点击 */
const busy = computed(() => updateState.downloading || updateState.installing);

const info = computed(() => updateState.info || {});

const progressWidth = computed(() => `${updateState.progress}%`);

const sizeText = computed(() => formatSize(info.value.file_size));

const actionText = computed(() => {
	if (updateState.installing) return "正在安装…";
	if (updateState.downloading) return `下载中 ${updateState.progress}%`;
	return "立即更新";
});

/** 安装包体积展示，App 端流量敏感，把 MB/KB 明确写出来 */
function formatSize(bytes) {
	const size = Number(bytes) || 0;
	if (size <= 0) return "";
	if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
	return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function onMaskTap() {
	// 强制更新与下载中都不允许关闭，避免用户卡在坏状态里
	if (isForced.value || busy.value) return;
	postponeUpdate();
}

function onLater() {
	if (busy.value) return;
	postponeUpdate();
}

async function onUpdate() {
	if (busy.value) return;
	try {
		await downloadAndInstall();
	} catch (_) {
		uni.showToast({
			title: updateState.error || "更新失败，请稍后重试",
			icon: "none",
		});
	}
}
</script>

<style scoped lang="scss">
/* 暗色通过页面根节点的 .theme-dark 后代选择器覆盖，
 * 与 date-detail-modal 等现有弹窗保持一致：组件内不自己判断主题，切主题时自动跟随 */
.update-mask {
	position: fixed;
	left: 0;
	right: 0;
	top: 0;
	bottom: 0;
	z-index: 999;
	display: flex;
	align-items: center;
	justify-content: center;
	background-color: rgba(0, 0, 0, 0.45);
}

.update-card {
	width: 600rpx;
	padding: 48rpx 44rpx 36rpx;
	border-radius: 32rpx;
	background-color: #ffffff;
	box-sizing: border-box;
}

.theme-dark .update-card,
.user-dark .update-card {
	background-color: #221f29;
}

.update-head {
	margin-bottom: 28rpx;
}

.update-title {
	display: block;
	font-size: 34rpx;
	font-weight: 600;
	color: #1a1a1a;
}

.theme-dark .update-title,
.user-dark .update-title {
	color: #ececf1;
}

.update-meta {
	display: block;
	margin-top: 12rpx;
	font-size: 24rpx;
	color: #999999;
}

.theme-dark .update-meta,
.user-dark .update-meta {
	color: #a09fae;
}

.update-note {
	max-height: 320rpx;
	margin-bottom: 12rpx;
}

.update-note-text {
	font-size: 26rpx;
	line-height: 1.7;
	color: #666666;
	white-space: pre-wrap;
}

.theme-dark .update-note-text,
.user-dark .update-note-text {
	color: #a09fae;
}

.update-note-empty {
	display: block;
	font-size: 26rpx;
	line-height: 1.7;
	color: #999999;
	margin-bottom: 12rpx;
}

.theme-dark .update-note-empty,
.user-dark .update-note-empty {
	color: #a09fae;
}

.update-progress {
	margin-top: 28rpx;
}

.update-progress-track {
	height: 10rpx;
	border-radius: 999rpx;
	background-color: rgba(0, 0, 0, 0.06);
	overflow: hidden;
}

.theme-dark .update-progress-track,
.user-dark .update-progress-track {
	background-color: rgba(255, 255, 255, 0.12);
}

.update-progress-bar {
	height: 100%;
	border-radius: 999rpx;
	background-color: var(--theme-primary);
	transition: width 0.2s ease;
}

.update-progress-text {
	display: block;
	margin-top: 14rpx;
	font-size: 24rpx;
	color: #999999;
}

.theme-dark .update-progress-text,
.user-dark .update-progress-text {
	color: #a09fae;
}

.update-error {
	display: block;
	margin-top: 20rpx;
	font-size: 24rpx;
	color: #dd524d;
}

.update-actions {
	display: flex;
	margin-top: 40rpx;
}

.update-btn {
	flex: 1;
	height: 88rpx;
	line-height: 88rpx;
	text-align: center;
	border-radius: 24rpx;
	font-size: 30rpx;
}

.update-btn + .update-btn {
	margin-left: 20rpx;
}

.update-btn--ghost {
	color: #666666;
	background-color: rgba(0, 0, 0, 0.05);
}

.theme-dark .update-btn--ghost,
.user-dark .update-btn--ghost {
	color: #a09fae;
	background-color: rgba(255, 255, 255, 0.08);
}

.update-btn--primary {
	color: #ffffff;
	background-color: var(--theme-primary);
}

.update-btn--disabled {
	opacity: 0.6;
}
</style>
