<template>
	<view v-if="visible" class="form-mask" @tap="onClose">
		<view class="form-modal" @tap.stop>
			<text class="form-title">{{ record ? "编辑身体数据" : "记录身体数据" }}</text>
			<text class="form-hint">未测量的项目留空即可</text>

			<view class="form-row">
				<text class="form-label">日期</text>
				<picker mode="date" :value="form.date" :end="todayKey" @change="onDateChange">
					<view class="form-date">{{ form.date }}</view>
				</picker>
			</view>

			<view class="form-grid">
				<view v-for="field in METRIC_FIELDS" :key="field.key" class="form-field">
					<text class="form-label">
						{{ field.label }}<text class="form-unit">（{{ field.unit }}）</text>
					</text>
					<input class="form-input" :type="field.integer ? 'number' : 'digit'" v-model="form[field.key]"
						:placeholder="field.placeholder" />
				</view>
			</view>

			<view class="form-field form-field--note">
				<text class="form-label">备注</text>
				<input class="form-input" v-model="form.note" placeholder="可选，如：晨起空腹" :maxlength="255" />
			</view>

			<view v-if="bmiPreview" class="form-bmi">
				<text class="form-bmi-label">按当前体重与身高估算 BMI</text>
				<text class="form-bmi-value">{{ bmiPreview }}</text>
			</view>

			<view class="form-btns">
				<text v-if="record" class="form-btn form-btn--delete" @tap="onDelete">删除</text>
				<text class="form-btn form-btn--cancel" @tap="onClose">取消</text>
				<text class="form-btn form-btn--save" @tap="onSubmit">{{ saving ? "保存中" : "保存" }}</text>
			</view>
		</view>
	</view>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { BODY_FORM_FIELDS as METRIC_FIELDS } from "@/constants/body-metrics.js";
import {
	createEmptyBodyMetricForm,
	buildBodyMetricFormValues,
	buildBodyMetricPayload,
	buildBmiPreview,
} from "@/selectors/body-form.js";

const props = defineProps({
	visible: { type: Boolean, default: false },
	// 编辑态记录；null = 新增
	record: { type: Object, default: null },
	// 新增时用上一次记录预填，常见场景只需改体重就能保存
	prefill: { type: Object, default: null },
	todayKey: { type: String, default: "" },
	saving: { type: Boolean, default: false },
});

const emit = defineEmits(["close", "submit", "delete"]);

const form = ref(createEmptyBodyMetricForm(props.todayKey));

// 每次打开时根据新增 / 编辑重新初始化表单
watch(
	() => props.visible,
	(visible) => {
		if (!visible) return;
		if (props.record) {
			form.value = buildBodyMetricFormValues(props.record, props.todayKey);
			return;
		}
		// 新增：用上一次记录预填，日期重置为今天、备注清空
		form.value = buildBodyMetricFormValues(props.prefill, props.todayKey);
		form.value.date = props.todayKey;
		form.value.note = "";
	},
	{ immediate: true },
);

const bmiPreview = computed(() => buildBmiPreview(form.value));

function onDateChange(event) {
	form.value.date = event.detail.value;
}

function onClose() {
	if (props.saving) return;
	emit("close");
}

function onSubmit() {
	if (props.saving) return;
	const result = buildBodyMetricPayload(form.value);
	if (result.error) {
		uni.showToast({ title: result.error, icon: "none" });
		return;
	}
	emit("submit", result.payload);
}

function onDelete() {
	if (props.saving) return;
	emit("delete");
}
</script>

<style lang="scss" scoped>
/* ---- 表单弹窗 ---- */
.form-mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background: rgba(6, 10, 18, 0.48);
	z-index: 999;
	display: flex;
	align-items: flex-end;
	justify-content: center;
}

.form-modal {
	width: 100%;
	max-height: 88vh;
	overflow-y: auto;
	box-sizing: border-box;
	background: #fff;
	border-radius: 32rpx 32rpx 0 0;
	padding: 36rpx 32rpx calc(40rpx + env(safe-area-inset-bottom));
	box-shadow: 0 -12rpx 40rpx rgba(15, 23, 42, 0.14);
}

.body-dark .form-modal {
	background: #2c2c2e;
}

.form-title {
	font-size: 32rpx;
	font-weight: 700;
	color: var(--theme-primary-strong);
	text-align: center;
	display: block;
}

.body-dark .form-title {
	color: var(--theme-primary);
}

.form-hint {
	font-size: 22rpx;
	color: #8a8f99;
	text-align: center;
	display: block;
	margin-top: 8rpx;
	margin-bottom: 24rpx;
}

.body-dark .form-hint {
	color: #8e8e93;
}

.form-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 20rpx;
	margin-bottom: 20rpx;
}

.form-date {
	height: 72rpx;
	line-height: 72rpx;
	padding: 0 28rpx;
	border-radius: 16rpx;
	border: 2rpx solid var(--theme-ring);
	background: #f8fafc;
	font-size: 28rpx;
	color: #1a1a1a;
}

.body-dark .form-date {
	background: #3a3a3c;
	border-color: var(--theme-soft-bg-dark);
	color: #e5e5e7;
}

.form-grid {
	display: flex;
	flex-wrap: wrap;
	gap: 16rpx 16rpx;
}

.form-field {
	width: calc(50% - 8rpx);
	margin-bottom: 8rpx;
}

.form-field--note {
	width: 100%;
	margin-top: 8rpx;
}

.form-label {
	font-size: 24rpx;
	color: #666;
	display: block;
	margin-bottom: 10rpx;
}

.body-dark .form-label {
	color: #c7c7cc;
}

.form-unit {
	font-size: 20rpx;
	color: #9a9aa0;
}

.form-input {
	height: 76rpx;
	padding: 0 20rpx;
	border-radius: 16rpx;
	border: 2rpx solid var(--theme-ring);
	background: #f8fafc;
	font-size: 26rpx;
	color: #1a1a1a;
	box-sizing: border-box;
}

.body-dark .form-input {
	background: #3a3a3c;
	border-color: var(--theme-soft-bg-dark);
	color: #e5e5e7;
}

.form-bmi {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-top: 16rpx;
	padding: 16rpx 20rpx;
	border-radius: 16rpx;
	background: var(--theme-soft-bg);
}

.body-dark .form-bmi {
	background: var(--theme-soft-bg-dark);
}

.form-bmi-label {
	font-size: 22rpx;
	color: #8a8f99;
}

.body-dark .form-bmi-label {
	color: #8e8e93;
}

.form-bmi-value {
	font-size: 30rpx;
	font-weight: 700;
	color: var(--theme-primary-strong);
}

.body-dark .form-bmi-value {
	color: var(--theme-primary);
}

.form-btns {
	display: flex;
	gap: 16rpx;
	margin-top: 32rpx;
}

.form-btn {
	flex: 1;
	height: 88rpx;
	border-radius: 44rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 28rpx;
	font-weight: 600;
}

.form-btn--cancel {
	background: #f8f8f8;
	color: #666;
}

.body-dark .form-btn--cancel {
	background: #3a3a3c;
	color: #c7c7cc;
}

.form-btn--save {
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
}

.form-btn--delete {
	background: rgba(255, 59, 48, 0.1);
	color: #ff3b30;
}

.form-btn:active {
	opacity: 0.75;
}
</style>
