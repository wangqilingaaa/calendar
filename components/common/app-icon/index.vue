<template>
	<view class="app-icon" :class="iconClass" :style="iconStyle"></view>
</template>

<script setup>
import { computed } from "vue";
import { resolveIconClass } from "@/utils/icons.js";

/**
 * 图标组件（全站唯一入口）
 *
 * 字形来自 CDN 的 Remix Icon，类名与码点见 styles/icons.css，
 * 语义名到图标名的映射见 utils/icons.js —— 这里只负责把三者拼起来。
 *
 * 用法：`<app-icon name="eat" :size="38" color="#fff" />`
 * 页面永远只写语义名，不写 ri-* 类名，换图标库时只改 utils/icons.js。
 */
const props = defineProps({
	// 语义名（utils/icons.js 的 ICON_MAP key）
	name: { type: String, required: true },
	// 字号，默认 rpx（750rpx = 屏宽）
	size: { type: Number, default: 40 },
	// 颜色。需要跟随 CSS 变量时传 "currentColor"，让外层 class 决定颜色
	color: { type: String, default: "#999" },
	// 尺寸单位：rpx（默认，小程序/普通页面）/ px（登录页这类 Web 布局页面）
	unit: { type: String, default: "rpx" },
});

const iconClass = computed(() => resolveIconClass(props.name));

// 保留为 computed，父组件动态改 name / size / color 时类名和内联样式能跟着更新
const iconStyle = computed(() => ({
	fontSize: props.size + props.unit,
	color: props.color,
	lineHeight: 1,
}));
</script>

<style scoped>
/* 图标必须撑成 1em 见方的盒子再居中：
 * inline-block 依赖行盒基线定位，字形会被整体抬高约 0.08em（框内偏上），
 * 这里改成 1em × 1em 的 inline-flex，水平/垂直都交给 flex 居中。 */
.app-icon {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 1em;
	height: 1em;
	line-height: 1;
	vertical-align: middle;
}
</style>
