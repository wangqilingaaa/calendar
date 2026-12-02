<template>
	<view class="color-page" :class="[pageThemeClass, { 'color-dark': isDark }]">
		<!-- 头部 -->
		<view class="color-head" :style="headStyle">
			<text class="head-back" @tap="goBack">‹</text>
			<text class="head-title">人物颜色</text>
			<text class="head-spacer"></text>
		</view>

		<!-- 说明 -->
		<view class="tip-card">
			<text class="tip-text">
				为每个人挑一个颜色，日历上的色点、事件标签都会使用它。颜色仅保存在本机，不会同步到账号。
			</text>
		</view>

		<!-- 人物配色列表 -->
		<view v-if="persons.length" class="card color-card">
			<view v-for="(p, index) in persons" :key="p.id" class="color-row"
				:class="{ 'color-row--divided': index > 0 }">
				<view class="color-person">
					<view class="color-dot" :style="{ backgroundColor: p.color }"></view>
					<text class="color-name">{{ p.identity_tag || p.name }}</text>
				</view>
				<view class="swatch-row">
					<view v-for="c in PERSON_COLORS" :key="c" class="swatch"
						:class="{ 'swatch--active': p.color === c }" :style="{ backgroundColor: c }"
						@tap="handlePickColor(p, c)">
						<app-icon v-if="p.color === c" name="check" :size="26" color="#fff" />
					</view>
				</view>
			</view>
		</view>

		<!-- 空状态 -->
		<view v-else class="card color-empty-card">
			<text class="empty-title">暂无可配色的人物</text>
			<text class="empty-desc">登录并完成伴侣绑定后，这里会列出所有人物</text>
		</view>

		<view v-if="persons.length" class="color-foot">
			<text class="color-hint">修改后立即生效</text>
			<text class="color-reset" @tap="handleResetColors">恢复默认</text>
		</view>
	</view>
</template>

<script setup>
import { ref } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { getTheme } from "@/store/theme.js";
import { getCurrentProfileThemeClass } from "@/store/profile-theme.js";
import { usePageHeadStyle } from "@/utils/page-head.js";
import {
	buildPersons,
	setPersonColor,
	clearPersonColors,
	PERSON_COLORS,
} from "@/store/persons.js";
import { getBindings } from "@/api/binding.js";
import AppIcon from "@/components/app-icon/index.vue";

const isDark = ref(getTheme() === "dark");
const pageThemeClass = ref(getCurrentProfileThemeClass());
const headStyle = usePageHeadStyle();

const persons = ref([]);
/** 缓存最近一次绑定数据，改色时无需重新请求接口 */
const bindingList = ref([]);

/* ---- 数据加载 ---- */
async function loadPersons() {
	try {
		const result = await getBindings();
		bindingList.value = Array.isArray(result?.list) ? result.list : [];
	} catch (_) {
		bindingList.value = [];
	}
	rebuildPersons();
}

/** buildPersons 会读取本地配色覆盖，因此本机自定义的颜色始终优先 */
function rebuildPersons() {
	persons.value = buildPersons(bindingList.value);
}

// onShow 覆盖首次进入与从绑定页返回（绑定关系变化后人物列表需要重建）
onShow(() => {
	isDark.value = getTheme() === "dark";
	pageThemeClass.value = getCurrentProfileThemeClass();
	loadPersons();
});

/* ---- 操作 ---- */
function handlePickColor(person, color) {
	if (person.color === color) return;
	setPersonColor(person.id, color);
	// 本地已落盘，重建人物列表保证取值口径与默认色一致
	rebuildPersons();
}

function handleResetColors() {
	clearPersonColors();
	rebuildPersons();
	uni.showToast({ title: "已恢复默认颜色", icon: "none" });
}

function goBack() {
	uni.navigateBack();
}
</script>

<style lang="scss" scoped>
.color-page {
	min-height: 100vh;
	padding-bottom: 80rpx;
	background: linear-gradient(180deg,
			var(--theme-page-top) 0%,
			var(--theme-page-mid) 220rpx,
			var(--theme-page-bottom) 100%);
}

.color-dark {
	background: linear-gradient(180deg,
			var(--theme-page-top-dark) 0%,
			var(--theme-page-mid-dark) 220rpx,
			var(--theme-page-bottom-dark) 100%);
}

/* ---- 头部 ---- */
.color-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 12rpx;
}

.head-back {
	font-size: 52rpx;
	font-weight: 200;
	color: #1a1a1a;
	width: 60rpx;
	text-align: center;
}

.color-dark .head-back {
	color: #e5e5e7;
}

.head-title {
	font-size: 34rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.color-dark .head-title {
	color: #e5e5e7;
}

.head-spacer {
	width: 60rpx;
}

/* ---- 说明 ---- */
.tip-card {
	margin: 0 24rpx 20rpx;
	padding: 22rpx 26rpx;
	background: var(--theme-soft-bg);
	border-radius: 20rpx;
}

.color-dark .tip-card {
	background: var(--theme-soft-bg-dark);
}

.tip-text {
	font-size: 23rpx;
	line-height: 1.6;
	color: var(--theme-primary-strong);
}

.color-dark .tip-text {
	color: var(--theme-primary);
}

/* ---- 卡片底座 ---- */
.card {
	margin: 0 24rpx 20rpx;
	padding: 24rpx 28rpx;
	background: rgba(255, 255, 255, 0.92);
	border: 1px solid rgba(255, 255, 255, 0.72);
	border-radius: 28rpx;
	box-shadow: 0 16rpx 36rpx rgba(31, 47, 70, 0.08);
}

.color-dark .card {
	background: rgba(37, 39, 46, 0.96);
	border-color: rgba(255, 255, 255, 0.06);
	box-shadow: 0 16rpx 36rpx rgba(0, 0, 0, 0.26);
}

/* ---- 人物配色 ---- */
.color-card {
	padding: 10rpx 28rpx;
}

.color-row {
	padding: 22rpx 0;
}

.color-row--divided {
	border-top: 1rpx solid #edf0f5;
}

.color-dark .color-row--divided {
	border-top-color: #48484a;
}

.color-person {
	display: flex;
	align-items: center;
}

.color-dot {
	width: 28rpx;
	height: 28rpx;
	border-radius: 50%;
	margin-right: 16rpx;
	flex-shrink: 0;
}

.color-name {
	font-size: 29rpx;
	font-weight: 600;
	color: #1a1a1a;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.color-dark .color-name {
	color: #e5e5e7;
}

.swatch-row {
	display: flex;
	flex-wrap: wrap;
	gap: 20rpx;
	margin-top: 20rpx;
	padding-left: 44rpx;
}

.swatch {
	width: 68rpx;
	height: 68rpx;
	border-radius: 50%;
	display: flex;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	border: 2rpx solid rgba(0, 0, 0, 0.06);
}

.swatch:active {
	opacity: 0.8;
}

.swatch--active {
	transform: scale(1.1);
	box-shadow: 0 8rpx 18rpx rgba(31, 47, 70, 0.32),
		0 16rpx 32rpx rgba(31, 47, 70, 0.18);
}

/* ---- 空状态 ---- */
.color-empty-card {
	padding: 40rpx 28rpx;
}

.empty-title {
	font-size: 28rpx;
	font-weight: 600;
	color: #1a1a1a;
	display: block;
}

.color-dark .empty-title {
	color: #e5e5e7;
}

.empty-desc {
	margin-top: 10rpx;
	font-size: 24rpx;
	line-height: 1.6;
	color: #8a8f99;
	display: block;
}

.color-dark .empty-desc {
	color: #8e8e93;
}

/* ---- 底部操作 ---- */
.color-foot {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin: 8rpx 30rpx 0;
}

.color-hint {
	font-size: 22rpx;
	color: #8a8f99;
}

.color-dark .color-hint {
	color: #8e8e93;
}

.color-reset {
	font-size: 25rpx;
	font-weight: 600;
	color: var(--theme-primary-strong);
	padding: 12rpx 0 12rpx 20rpx;
}

.color-dark .color-reset {
	color: var(--theme-primary);
}
</style>
