<template>
	<view class="add-bar" :class="variant === 'drawer' ? 'add-row' : ''">
		<input class="add-input" :class="'add-input--' + variant" v-model="addInput" :placeholder="placeholder"
			confirm-type="done" @confirm="onAdd" />
		<view class="add-btn" :class="'add-btn--' + variant" @tap="onAdd">+</view>
	</view>
</template>

<script setup>
/**
 * 底部面板的「输入 + 新增」行（菜单加菜 / 采购加食材共用）。
 * 打开面板时自动清空输入框，确认或点 + 后 trim 并 emit add(name)。
 */
import { ref, watch } from "vue";

const props = defineProps({
	visible: { type: Boolean, default: false },
	variant: {
		type: String,
		default: "modal",
		validator: (value) => ["modal", "drawer"].includes(value),
	},
	placeholder: { type: String, default: "" },
});

const emit = defineEmits(["add"]);

const addInput = ref("");

watch(
	() => props.visible,
	(visible) => {
		if (visible) addInput.value = "";
	},
	{ immediate: true },
);

function onAdd() {
	const name = addInput.value.trim();
	if (!name) return;
	emit("add", name);
	addInput.value = "";
}
</script>

<style lang="scss" scoped>
.add-bar {
	display: flex;
	align-items: center;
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
}

.add-btn:active {
	opacity: 0.7;
}

/* ====== modal 变体（菜单弹窗） ====== */
.add-input--modal {
	flex: 1;
	height: 76rpx;
	border: 1px solid var(--theme-ring);
	border-radius: 40rpx;
	padding: 0 28rpx;
	font-size: 26rpx;
	background: #f8f8f8;
	color: #1a1a1a;
}

.modal-dark .add-input--modal {
	background: #2c2c2e;
	border-color: var(--theme-soft-bg-dark);
	color: #e5e5e7;
}

.add-btn--modal {
	margin-left: 14rpx;
	box-shadow: 0 10rpx 20rpx var(--theme-ring);
}

.modal-dark .add-btn--modal {
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
}

/* ====== drawer 变体（采购清单） ====== */
.add-row {
	margin-top: 16rpx;
}

.add-input--drawer {
	flex: 1;
	box-sizing: border-box;
	height: 80rpx;
	border-radius: 40rpx;
	background: #f7f5fc;
	padding: 0 32rpx;
	font-size: 26rpx;
	color: #1a1a1a;
}

.sheet-dark .add-input--drawer {
	background: #33303c;
	color: #ececf1;
}

.add-btn--drawer {
	margin-left: 18rpx;
	box-shadow: 0 12rpx 28rpx var(--theme-ring);
}
</style>
