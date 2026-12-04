<template>
	<view class="li-icon" :class="iconClass" :style="iconStyle"></view>
</template>

<script setup>
import { computed } from "vue";

// Lucide Icons 映射表（业务语义 → li- 类名）
// 图标字体见 static/fonts/lucide.css，改图标时替换该文件即可
const ICON_MAP = {
	water: "li-droplet",
	eat: "li-utensils",
	exercise: "li-dumbbell",
	medicine: "li-pill",
	study: "li-book-open",
	weight: "li-scale",
	anniversary: "li-heart",
	task: "li-circle-check",
	custom: "li-pencil",
	edit: "li-pencil-line",
	both: "li-users",
	statistics: "li-chart-column",
	// 「我的」页设置项
	profile: "li-user",
	binding: "li-users",
	color: "li-palette",
	theme: "li-moon",
	meal: "li-calendar",
	sun: "li-sun",
	moon: "li-moon",
	// 周餐计划：餐次语义图标
	breakfast: "li-sun",
	lunch: "li-utensils",
	dinner: "li-moon",
	snack: "li-heart",
	mic: "li-mic",
	ai: "li-sparkles",
	close: "li-x",
	send: "li-send",
	check: "li-check",
	// 统一 header 的返回按钮
	back: "li-chevron-left",
};

const props = defineProps({
	name: { type: String, required: true },
	size: { type: Number, default: 40 },
	color: { type: String, default: "#999" },
});

// 这里保留为 computed，是为了让父组件动态修改 name / size / color 时，
// 图标类名和内联样式仍能跟着响应式更新。
const iconClass = computed(() => ICON_MAP[props.name] || "li-pencil");
const iconStyle = computed(() => ({
	fontSize: props.size + "rpx",
	color: props.color,
	lineHeight: 1,
}));
</script>

<style scoped>
/* 图标必须撑成 1em 见方的盒子再居中：
 * inline-block 依赖行盒基线定位，字形会被整体抬高约 0.08em（框内偏上），
 * 这里改成 1em × 1em 的 inline-flex，水平/垂直都交给 flex 居中。 */
.li-icon {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 1em;
	height: 1em;
	line-height: 1;
	vertical-align: middle;
}
</style>
