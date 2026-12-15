<template>
	<view class="block">
		<view class="status-row">
			<view v-for="s in statuses" :key="s.id" class="status-dot" :class="{ active: currentStatus === s.id }"
				@tap="$emit('select', s.id)">
				<view class="dot-circle" :style="dotStyle(s)"></view>
				<text>{{ s.name }}</text>
			</view>
		</view>
	</view>
</template>

<script setup>
const props = defineProps({
	statuses: { type: Array, default: () => [] },
	currentStatus: { type: String, default: "normal" },
});

defineEmits(["select"]);

function dotStyle(status) {
	const active = props.currentStatus === status.id;
	if (status.color === "transparent") return { borderColor: "#ddd" };
	return {
		backgroundColor: active ? status.color : "transparent",
		borderColor: active ? status.color : "#ddd",
	};
}
</script>

<style lang="scss" scoped>
@import "./section.scss";

.status-row {
	display: flex;
}

.status-dot {
	display: flex;
	align-items: center;
	font-size: 24rpx;
	color: #999;
	padding: 8rpx 0;
	margin-right: 40rpx;
}

.status-dot.active {
	font-weight: 600;
	color: #1a1a1a;
}

.modal-dark .status-dot {
	color: #8e8e93;
}

.modal-dark .status-dot.active {
	color: #e5e5e7;
}

.dot-circle {
	width: 16rpx;
	height: 16rpx;
	border-radius: 50%;
	border: 2rpx solid #ddd;
	background: transparent;
	margin-right: 10rpx;
}
</style>
