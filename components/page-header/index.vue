<template>
	<view class="ph" :class="{ 'ph-dark': isDark }" :style="headStyle">
		<!-- 左侧：返回按钮 / left slot -->
		<view class="ph-side ph-left">
			<view v-if="showBack" class="ph-btn" @tap="$emit('back')">
				<app-icon name="back" :size="36" :color="iconColor" />
			</view>
			<slot name="left"></slot>
		</view>

		<!-- 标题：绝对定位精确居中，不受左右宽度影响 -->
		<text v-if="title" class="ph-title">{{ title }}</text>

		<!-- 右侧：right slot 优先，否则用 props 描述的单个动作 -->
		<view class="ph-side ph-right">
			<slot name="right">
				<text v-if="rightText" class="ph-text-btn" @tap="$emit('right-tap')">{{ rightText }}</text>
				<view v-else-if="rightIcon" class="ph-btn" @tap="$emit('right-tap')">
					<app-icon :name="rightIcon" :size="36" :color="iconColor" />
					<text v-if="rightBadge" class="ph-badge">{{ rightBadge }}</text>
				</view>
			</slot>
		</view>
	</view>
</template>

<script setup>
import { ref, computed } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { getTheme } from "@/store/theme.js";
import { usePageHeadStyle } from "@/utils/page-head.js";
import AppIcon from "@/components/app-icon/index.vue";

/**
 * 统一自定义导航栏。
 *
 * 所有 navigationStyle: custom 的页面都用它，保证状态栏适配、返回按钮、
 * 标题字重、右侧动作形态、深色配色只有一套实现。
 * 深色由组件自己读 getTheme()，不依赖各页面五花八门的 xxx-dark 类名。
 */
const props = defineProps({
	title: { type: String, default: "" },
	// 是否显示返回按钮；首页等根页面传 false
	showBack: { type: Boolean, default: true },
	// 右侧文字动作（与 rightIcon 二选一）
	rightText: { type: String, default: "" },
	// 右侧图标动作（app-icon 的 name）
	rightIcon: { type: String, default: "" },
	// 右侧图标上的角标；0 / 空串不显示
	rightBadge: { type: [Number, String], default: 0 },
});

defineEmits(["back", "right-tap"]);

const isDark = ref(getTheme() === "dark");

// 左右内边距统一 24rpx；微信端右侧仍由 page-head 避让胶囊
const baseStyle = usePageHeadStyle({ sidePadding: "24rpx" });

const headStyle = computed(() => {
	const style = { ...baseStyle.value };
	// 组件用 flex 垂直居中，不需要 lineHeight（它会让子元素继承出行高）
	delete style.lineHeight;
	return style;
});

const iconColor = computed(() => (isDark.value ? "#ececf1" : "#1a1a1a"));

// 从「我的」等页面切回时同步明暗模式
onShow(() => {
	isDark.value = getTheme() === "dark";
});
</script>

<style lang="scss" scoped>
.ph {
	--ph-text: #1a1a1a;
	--ph-strip: rgba(255, 255, 255, 0.72);

	display: flex;
	align-items: center;
	justify-content: space-between;
	position: relative;
	flex-shrink: 0;
}

.ph-dark {
	--ph-text: #ececf1;
	--ph-strip: rgba(42, 39, 51, 0.82);
}

/* 两侧等宽，保证标题绝对居中时不因左右内容宽度不同而偏移 */
.ph-side {
	display: flex;
	align-items: center;
	min-width: 64rpx;
}

.ph-left {
	justify-content: flex-start;
}

.ph-right {
	justify-content: flex-end;
}

/* 多个图标按钮之间的间距（首页右侧有 3 个） */
.ph-side :deep(.ph-btn + .ph-btn) {
	margin-left: 8rpx;
}

/* 用 :deep 是因为 right slot 里的按钮由父组件渲染，拿不到本组件的 scope id；
 * 组件自己模板里的返回按钮 / rightIcon 按钮同样是 .ph-side 的后代，一并命中 */
.ph-side :deep(.ph-btn) {
	width: 64rpx;
	height: 64rpx;
	border-radius: 20rpx;
	background: var(--ph-strip);
	display: flex;
	align-items: center;
	justify-content: center;
	position: relative;
	flex-shrink: 0;
}

.ph-side :deep(.ph-btn:active) {
	opacity: 0.7;
}

.ph-title {
	position: absolute;
	left: 50%;
	transform: translateX(-50%);
	font-size: 34rpx;
	font-weight: 700;
	color: var(--ph-text);
	white-space: nowrap;
	pointer-events: none;
}

.ph-text-btn {
	font-size: 28rpx;
	font-weight: 600;
	color: var(--theme-primary-strong);
	padding: 0 8rpx;
	white-space: nowrap;
}

.ph-dark .ph-text-btn {
	color: var(--theme-primary);
}

.ph-text-btn:active {
	opacity: 0.7;
}

.ph-badge {
	position: absolute;
	top: -8rpx;
	right: -10rpx;
	min-width: 32rpx;
	height: 32rpx;
	padding: 0 8rpx;
	border-radius: 16rpx;
	background: #ff7a45;
	color: #fff;
	font-size: 20rpx;
	font-weight: 700;
	line-height: 32rpx;
	text-align: center;
}

/* left slot 里的大标题（首页年份）；slot 内容由父组件渲染，需 :deep 穿透 */
.ph-left :deep(.ph-big) {
	font-size: 48rpx;
	font-weight: 700;
	color: var(--ph-text);
	padding-left: 8rpx;
}
</style>
