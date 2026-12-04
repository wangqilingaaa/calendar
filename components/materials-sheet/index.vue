<template>
	<view class="sheet-mask" :class="{ 'sheet-dark': isDark }" v-if="visible" @tap="$emit('close')">
		<view class="sheet" @tap.stop>
			<view class="grabber"></view>

			<!-- 标题 + 进度 -->
			<view class="sheet-head">
				<view class="head-left">
					<text class="head-title">本周采购清单</text>
					<text class="head-sub">{{ rangeText }} · 共 {{ materials.length }} 样</text>
				</view>
				<text class="head-progress" v-if="materials.length">已购 {{ purchasedCount }}/{{ materials.length }}</text>
			</view>

			<view class="progress-bar" v-if="materials.length">
				<view class="progress-fill" :style="{ width: progressPercent + '%' }"></view>
			</view>

			<!-- 食材 chips -->
			<scroll-view class="chip-scroll" scroll-y v-if="materials.length">
				<view class="chips">
					<view v-for="(mt, i) in materials" :key="mt.id || i" class="chip"
						:class="{ 'chip--done': mt.purchased }" @tap="onToggle(i)">
						<view class="chip-check" :class="{ 'chip-check--done': mt.purchased }">
							<app-icon v-if="mt.purchased" name="check" :size="20" color="#fff" />
						</view>
						<text class="chip-text">{{ mt.name }}</text>
						<text class="chip-del" @tap.stop="onRemove(i)">×</text>
					</view>
				</view>
			</scroll-view>
			<view v-else class="empty-tip">还没有食材，先在下面添加</view>

			<!-- 添加 -->
			<view class="add-row">
				<input class="add-input" v-model="addInput" placeholder="添加食材，如 豆腐" confirm-type="done"
					@confirm="onAdd" />
				<view class="add-btn" @tap="onAdd">+</view>
			</view>

			<view class="sheet-foot">
				<text v-if="purchasedCount" class="foot-link danger" @tap="$emit('clear-purchased')">清空已购</text>
				<text class="foot-link foot-link--right" @tap="$emit('close')">完成</text>
			</view>
		</view>
	</view>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { getTheme } from "@/store/theme.js";
import AppIcon from "@/components/app-icon/index.vue";

const props = defineProps({
	visible: { type: Boolean, default: false },
	rangeText: { type: String, default: "" },
	materials: { type: Array, default: () => [] },
	purchasedCount: { type: Number, default: 0 },
});

const emit = defineEmits(["close", "toggle", "remove", "add", "clear-purchased"]);

const isDark = ref(getTheme() === "dark");
const addInput = ref("");

const progressPercent = computed(() => {
	if (!props.materials.length) return 0;
	return Math.round((props.purchasedCount / props.materials.length) * 100);
});

// 每次打开同步主题并清空输入框
watch(
	() => props.visible,
	(visible) => {
		if (visible) {
			isDark.value = getTheme() === "dark";
			addInput.value = "";
		}
	},
	{ immediate: true },
);

function onToggle(index) {
	emit("toggle", index);
}

function onRemove(index) {
	emit("remove", index);
}

function onAdd() {
	const name = addInput.value.trim();
	if (!name) return;
	emit("add", name);
	addInput.value = "";
}
</script>

<style lang="scss" scoped>
.sheet-mask {
	position: fixed;
	top: 0;
	right: 0;
	bottom: 0;
	left: 0;
	background: rgba(20, 16, 40, 0.42);
	z-index: 999;
	display: flex;
	align-items: flex-end;
}

.sheet {
	background: #fff;
	border-radius: 52rpx 52rpx 0 0;
	width: 100%;
	/* 必须 border-box：项目没有全局 box-sizing，content-box 下
	 * width:100% + 左右 padding 会让抽屉比屏幕宽 72rpx，右侧内容被裁掉 */
	box-sizing: border-box;
	max-height: 78vh;
	display: flex;
	flex-direction: column;
	overflow: hidden;
	/* 简写里不能混 constant()/env()：不支持时整条 padding 会被丢弃，内容贴边 */
	padding: 20rpx 36rpx 40rpx;
	padding-bottom: calc(40rpx + constant(safe-area-inset-bottom));
	padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
	box-shadow: 0 -20rpx 80rpx rgba(0, 0, 0, 0.12);
}

.sheet-dark .sheet {
	background: #2a2733;
}

.grabber {
	width: 76rpx;
	height: 8rpx;
	border-radius: 4rpx;
	background: #e3e0ee;
	margin: 0 auto 28rpx;
	flex-shrink: 0;
}

.sheet-dark .grabber {
	background: #44404e;
}

/* ====== 标题 ====== */
.sheet-head {
	display: flex;
	align-items: flex-end;
	justify-content: space-between;
	margin-bottom: 24rpx;
	flex-shrink: 0;
}

.head-left {
	display: flex;
	flex-direction: column;
}

.head-title {
	font-size: 38rpx;
	font-weight: 800;
	color: #1a1a1a;
}

.sheet-dark .head-title {
	color: #ececf1;
}

.head-sub {
	font-size: 24rpx;
	color: #a0a0ab;
	margin-top: 6rpx;
}

.sheet-dark .head-sub {
	color: #77748a;
}

.head-progress {
	font-size: 24rpx;
	color: #1d9e75;
	font-weight: 700;
}

.progress-bar {
	height: 12rpx;
	border-radius: 6rpx;
	background: #f0eef7;
	overflow: hidden;
	margin-bottom: 32rpx;
	flex-shrink: 0;
}

.sheet-dark .progress-bar {
	background: #38343f;
}

.progress-fill {
	height: 100%;
	border-radius: 6rpx;
	background: linear-gradient(90deg, var(--theme-primary), var(--theme-secondary));
	transition: width 0.3s;
}

/* ====== 食材 chips ====== */
/* min-height: 0 是关键：flex item 默认 min-height:auto 不会收缩，
 * 食材多了会把添加输入框和「完成」挤出屏幕外 */
.chip-scroll {
	flex: 1 1 auto;
	min-height: 0;
	max-height: 40vh;
	overflow: hidden;
}

.chips {
	display: flex;
	flex-wrap: wrap;
}

.chip {
	display: inline-flex;
	align-items: center;
	height: 64rpx;
	padding: 0 24rpx 0 18rpx;
	border-radius: 32rpx;
	background: #f7f5fc;
	margin: 0 16rpx 16rpx 0;
}

.sheet-dark .chip {
	background: #33303c;
}

.chip-check {
	width: 32rpx;
	height: 32rpx;
	border-radius: 50%;
	border: 3rpx solid #cfcadf;
	flex-shrink: 0;
	display: flex;
	align-items: center;
	justify-content: center;
}

.chip-check--done {
	background: #1d9e75;
	border-color: #1d9e75;
}

.sheet-dark .chip-check {
	border-color: #55506a;
}

.chip-text {
	font-size: 26rpx;
	color: #1a1a1a;
	margin-left: 12rpx;
}

.sheet-dark .chip-text {
	color: #ececf1;
}

.chip-del {
	font-size: 30rpx;
	color: #c6c2d6;
	margin-left: 10rpx;
	font-weight: 300;
	line-height: 1;
}

.sheet-dark .chip-del {
	color: #5b576b;
}

.chip--done {
	background: #eefaf5;
}

.sheet-dark .chip--done {
	background: rgba(29, 158, 117, 0.18);
}

.chip--done .chip-text {
	color: #8a9792;
}

.empty-tip {
	text-align: center;
	font-size: 26rpx;
	color: #a0a0ab;
	padding: 40rpx 0 48rpx;
}

.sheet-dark .empty-tip {
	color: #77748a;
}

/* ====== 添加行 ====== */
.add-row {
	display: flex;
	align-items: center;
	flex-shrink: 0;
	margin-top: 16rpx;
}

.add-input {
	flex: 1;
	box-sizing: border-box;
	height: 80rpx;
	border-radius: 40rpx;
	background: #f7f5fc;
	padding: 0 32rpx;
	font-size: 26rpx;
	color: #1a1a1a;
}

.sheet-dark .add-input {
	background: #33303c;
	color: #ececf1;
}

.add-btn {
	flex-shrink: 0;
	width: 80rpx;
	height: 80rpx;
	border-radius: 50%;
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
	font-size: 40rpx;
	font-weight: 300;
	line-height: 80rpx;
	text-align: center;
	margin-left: 18rpx;
	box-shadow: 0 12rpx 28rpx var(--theme-ring);
}

.add-btn:active {
	opacity: 0.7;
}

/* ====== 底部 ====== */
/* 不用 space-between：没有「清空已购」时左侧是 0 宽空 text，
 * space-between 会把「完成」甩到最左边。改成「完成」自己 margin-left:auto 靠右 */
.sheet-foot {
	display: flex;
	align-items: center;
	margin-top: 28rpx;
	flex-shrink: 0;
}

.foot-link {
	font-size: 26rpx;
	color: #a0a0ab;
	padding: 12rpx 0;
	font-weight: 500;
}

.foot-link--right {
	margin-left: auto;
}

.sheet-dark .foot-link {
	color: #77748a;
}

.foot-link.danger {
	color: #ff3b30;
}
</style>
