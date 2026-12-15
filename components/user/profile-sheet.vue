<template>
	<view v-if="visible" class="mask" @tap="$emit('close')">
		<view class="sheet" @tap.stop>
			<view class="sheet-bar"></view>
			<view class="sheet-head">
				<text class="sheet-side" @tap="$emit('close')">取消</text>
				<text class="sheet-title">个人资料</text>
				<text class="sheet-side sheet-side--save" @tap="onSave">保存</text>
			</view>

			<text class="field-label">身份标签</text>
			<input class="field-input" v-model="editIdentityTag" placeholder="例如：老婆、老公" :maxlength="20"
				:placeholder-style="'color:' + placeholderColor" />

			<text class="field-label">性别</text>
			<view class="seg">
				<view v-for="option in GENDER_OPTIONS" :key="option.label" class="seg-item"
					:class="{ 'seg-item--on': editGender === option.value }" @tap="editGender = option.value">
					{{ option.label }}
				</view>
			</view>
			<text class="field-hint">性别只影响你自己的界面配色，不会同步给对方。</text>
		</view>
	</view>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { isDarkTheme } from "@/store/theme.js";

const GENDER_OPTIONS = [
	{ label: "男", value: "男" },
	{ label: "女", value: "女" },
	{ label: "不设置", value: "" },
];

const props = defineProps({
	visible: { type: Boolean, default: false },
	identityTag: { type: String, default: "" },
	gender: { type: String, default: "" },
});

const emit = defineEmits(["close", "save"]);

const editIdentityTag = ref("");
const editGender = ref("");
const placeholderColor = computed(() =>
	isDarkTheme.value ? "#5b5766" : "#bfc2cb",
);

// 每次打开抽屉时用当前资料回填；历史值不在三档内时归一化为「不设置」
watch(
	() => props.visible,
	(visible) => {
		if (!visible) return;
		editIdentityTag.value = props.identityTag || "";
		editGender.value = GENDER_OPTIONS.some(
			(option) => option.value === props.gender,
		)
			? props.gender
			: "";
	},
	{ immediate: true },
);

function onSave() {
	emit("save", {
		identityTag: editIdentityTag.value.trim(),
		gender: editGender.value,
	});
}
</script>

<style lang="scss" scoped>
/* ====== 编辑资料抽屉 ====== */
.mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 999;
	display: flex;
	align-items: flex-end;
	background: rgba(6, 10, 18, 0.45);
	animation: mask-in 0.2s ease-out;
}

@keyframes mask-in {
	from {
		opacity: 0;
	}

	to {
		opacity: 1;
	}
}

.sheet {
	width: 100%;
	padding: 16rpx 40rpx calc(40rpx + env(safe-area-inset-bottom));
	background: var(--u-card-solid);
	border-radius: 44rpx 44rpx 0 0;
	animation: sheet-up 0.26s cubic-bezier(0.22, 0.8, 0.3, 1);
}

@keyframes sheet-up {
	from {
		transform: translateY(100%);
	}

	to {
		transform: translateY(0);
	}
}

.sheet-bar {
	width: 72rpx;
	height: 8rpx;
	margin: 0 auto 20rpx;
	border-radius: 4rpx;
	background: var(--u-track);
}

.sheet-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 32rpx;
}

.sheet-title {
	font-size: 32rpx;
	font-weight: 600;
	color: var(--u-text);
}

.sheet-side {
	font-size: 28rpx;
	color: var(--u-text2);
	padding: 8rpx 0;
}

.sheet-side--save {
	color: var(--theme-primary-strong);
	font-weight: 600;
}

.user-dark .sheet-side--save {
	color: var(--theme-primary);
}

.field-label {
	display: block;
	margin: 0 8rpx 14rpx;
	font-size: 24rpx;
	color: var(--u-text2);
}

.field-input {
	height: 96rpx;
	padding: 0 28rpx;
	margin-bottom: 32rpx;
	border-radius: 24rpx;
	border: 2rpx solid var(--u-line);
	background: var(--u-input-bg);
	font-size: 30rpx;
	color: var(--u-text);
}

.seg {
	display: flex;
	padding: 6rpx;
	margin-bottom: 18rpx;
	border-radius: 24rpx;
	border: 2rpx solid var(--u-line);
	background: var(--u-input-bg);
}

.seg-item {
	flex: 1;
	height: 76rpx;
	line-height: 76rpx;
	text-align: center;
	font-size: 28rpx;
	color: var(--u-text2);
	border-radius: 18rpx;
	transition: background-color 0.18s, color 0.18s;
}

.seg-item--on {
	background: var(--u-card-solid);
	color: var(--u-text);
	font-weight: 600;
	box-shadow: 0 2rpx 8rpx rgba(20, 20, 43, 0.08);
}

.user-dark .seg-item--on {
	background: rgba(255, 255, 255, 0.1);
}

.field-hint {
	display: block;
	margin: 4rpx 8rpx 0;
	font-size: 22rpx;
	line-height: 1.6;
	color: var(--u-text3);
}
</style>
