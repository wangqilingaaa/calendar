<template>
	<view v-if="visible" class="base-mask"
		:class="[variant === 'drawer' ? 'sheet-mask' : 'modal-mask', darkClass]" @tap="$emit('close')">
		<view class="base-panel" :class="variant === 'drawer' ? 'sheet' : 'modal-sheet'" @tap.stop>
			<slot />
		</view>
	</view>
</template>

<script setup>
/**
 * 底部面板通用外壳（遮罩 + 面板 + 安全区 + 深色适配）。
 *
 * variant:
 * - "modal"  ：菜单 / 日期详情等底部弹窗（圆角 32rpx，整面板可滚动）
 * - "drawer" ：采购清单等底部抽屉（圆角 52rpx，避开底部安全区）
 * 深色直接订阅响应式主题；内容区的深色样式由使用方通过 `.modal-dark` / `.sheet-dark` 祖先类匹配。
 */
import { computed } from "vue";
import { isDarkTheme } from "@/store/theme.js";

const props = defineProps({
	visible: { type: Boolean, default: false },
	variant: {
		type: String,
		default: "modal",
		validator: (value) => ["modal", "drawer"].includes(value),
	},
});

defineEmits(["close"]);

const darkClass = computed(() => {
	if (!isDarkTheme.value) return "";
	return props.variant === "drawer" ? "sheet-dark" : "modal-dark";
});
</script>

<style lang="scss" scoped>
.base-mask {
	position: fixed;
	top: 0;
	right: 0;
	bottom: 0;
	left: 0;
	z-index: 999;
	display: flex;
	align-items: flex-end;
}

/* ====== modal 变体 ====== */
.modal-mask {
	background: rgba(0, 0, 0, 0.4);
}

.modal-sheet {
	background: #fff;
	border-radius: 32rpx 32rpx 0 0;
	width: 100%;
	max-height: 75vh;
	display: flex;
	flex-direction: column;
	padding-bottom: 40rpx;
	overflow-y: auto;
	box-shadow: 0 -8rpx 40rpx rgba(0, 0, 0, 0.06);
}

.modal-dark .modal-sheet {
	background: #1c1c1e;
}

/* ====== drawer 变体 ====== */
.sheet-mask {
	background: rgba(20, 16, 40, 0.42);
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
</style>
