<template>
	<text class="group-title">账号与关系</text>
	<view class="card">
		<view class="row" @tap="$emit('edit-profile')">
			<view class="row-icon">
				<app-icon name="profile" :size="38" :color="themeColor" />
			</view>
			<text class="row-label">个人资料</text>
			<text class="row-value">{{ profileText }}</text>
			<text class="row-arrow">›</text>
		</view>
		<view class="row-divider"></view>

		<view class="row" @tap="$emit('open-binding')">
			<view class="row-icon">
				<app-icon name="binding" :size="38" :color="themeColor" />
			</view>
			<text class="row-label">伴侣绑定</text>
			<text class="row-value">{{ bindingRowText }}</text>
			<text v-if="pendingIncomingCount" class="row-badge">{{ pendingIncomingCount }}</text>
			<text class="row-arrow">›</text>
		</view>
		<view class="row-divider"></view>

		<view class="row" @tap="$emit('open-color')">
			<view class="row-icon">
				<app-icon name="color" :size="38" :color="themeColor" />
			</view>
			<text class="row-label">人物颜色</text>
			<view class="dots">
				<view v-for="person in colorPersons" :key="person.id" class="dot"
					:style="{ backgroundColor: person.color }"></view>
			</view>
			<text class="row-arrow">›</text>
		</view>
	</view>
</template>

<script setup>
import AppIcon from "@/components/common/app-icon/index.vue";

defineProps({
	profileText: { type: String, default: "" },
	bindingRowText: { type: String, default: "" },
	pendingIncomingCount: { type: Number, default: 0 },
	colorPersons: { type: Array, default: () => [] },
	themeColor: { type: String, default: "" },
});

defineEmits(["edit-profile", "open-binding", "open-color"]);
</script>

<style lang="scss" scoped>
@import "./section.scss";

.dots {
	display: flex;
	align-items: center;
}

.dot {
	width: 22rpx;
	height: 22rpx;
	border-radius: 50%;
	margin-left: 10rpx;
	flex: none;
}
</style>
