<template>
	<view class="body-page" :class="[pageThemeClass, { 'body-dark': isDark }]">
		<!-- 头部 -->
		<view class="body-head" :style="headStyle">
			<text class="head-back" @tap="goBack">‹</text>
			<text class="head-title">身体数据</text>
			<text class="head-action" @tap="openCreate">记录</text>
		</view>

		<!-- 最新数据 -->
		<view v-if="latest" class="card summary-card">
			<view class="summary-head">
				<view class="summary-title-wrap">
					<app-icon name="weight" :size="34" color="#FF6B6B" />
					<text class="summary-title">最新数据</text>
				</view>
				<text class="summary-date">{{ latest.date }}</text>
			</view>
			<view class="summary-grid">
				<view v-for="item in latestChips" :key="item.key" class="summary-item">
					<text class="summary-value">{{ item.value }}</text>
					<text class="summary-label">{{ item.label }}</text>
				</view>
			</view>
		</view>

		<!-- 趋势 -->
		<view v-if="trendOptions.length" class="card trend-card">
			<view class="trend-chips">
				<view v-for="opt in trendOptions" :key="opt.key" class="trend-chip"
					:class="{ 'trend-chip--active': activeTrend.key === opt.key }" @tap="trendKey = opt.key">
					{{ opt.label }}
				</view>
			</view>
			<view class="trend-chart-wrap">
				<trend-line-chart :points="trendPoints" :color="activeTrend.color" :unit="activeTrend.unit"
					:dark="isDark" />
			</view>
		</view>

		<!-- 历史记录 -->
		<view v-if="groups.length" class="history">
			<view v-for="group in groups" :key="group.date" class="history-group">
				<view class="history-date-row">
					<text class="history-date">{{ group.date }}</text>
					<text class="history-weekday">{{ group.weekday }}</text>
				</view>
				<view v-for="record in group.records" :key="record.id" class="card record-card"
					@tap="openEdit(record)">
					<view class="record-main">
						<view class="record-chips">
							<view v-for="chip in recordChips(record)" :key="chip.key" class="record-chip">
								<text class="record-chip-label">{{ chip.label }}</text>
								<text class="record-chip-value">{{ chip.value }}</text>
							</view>
						</view>
						<text v-if="record.note" class="record-note">{{ record.note }}</text>
					</view>
					<text class="record-arrow">›</text>
				</view>
			</view>
		</view>

		<!-- 空状态 -->
		<view v-else-if="!loading" class="card empty-card">
			<text class="empty-title">还没有身体记录</text>
			<text class="empty-desc">记录体重、体脂率、三围与手臂腿部围度，用于后续趋势分析</text>
			<text class="empty-btn" @tap="openCreate">记一笔</text>
		</view>

		<!-- 新增 / 编辑弹窗 -->
		<view v-if="showForm" class="form-mask" @tap="closeForm">
			<view class="form-modal" @tap.stop>
				<text class="form-title">{{ editingId ? "编辑身体数据" : "记录身体数据" }}</text>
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
					<text v-if="editingId" class="form-btn form-btn--delete" @tap="handleDelete">删除</text>
					<text class="form-btn form-btn--cancel" @tap="closeForm">取消</text>
					<text class="form-btn form-btn--save" @tap="handleSave">{{ saving ? "保存中" : "保存" }}</text>
				</view>
			</view>
		</view>
	</view>
</template>

<script setup>
import { ref, computed } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { getTheme } from "@/store/theme.js";
import { getCurrentProfileThemeClass } from "@/store/profile-theme.js";
import AppIcon from "@/components/app-icon/index.vue";
import TrendLineChart from "@/components/trend-line-chart/index.vue";
import {
	queryBodyMetricsByRange,
	createBodyMetric,
	updateBodyMetric,
	deleteBodyMetric,
} from "@/api/body-metrics.js";

const isDark = ref(getTheme() === "dark");
const pageThemeClass = ref(getCurrentProfileThemeClass());

/* ---- 指标字段定义（与后端校验区间保持一致） ---- */
const METRIC_FIELDS = [
	{ key: "weight_kg", label: "体重", unit: "kg", placeholder: "如 70.5", min: 20, max: 300 },
	{ key: "body_fat_pct", label: "体脂率", unit: "%", placeholder: "如 20", min: 1, max: 75 },
	{ key: "muscle_mass_kg", label: "肌肉量", unit: "kg", placeholder: "如 30.2", min: 1, max: 150 },
	{ key: "water_pct", label: "水分率", unit: "%", placeholder: "如 55", min: 10, max: 80 },
	{ key: "visceral_fat_level", label: "内脏脂肪", unit: "等级", placeholder: "如 8", min: 1, max: 60 },
	{ key: "bmr_kcal", label: "基础代谢", unit: "kcal", placeholder: "如 1550", min: 500, max: 5000, integer: true },
	{ key: "height_cm", label: "身高", unit: "cm", placeholder: "如 175", min: 50, max: 250 },
	{ key: "chest_cm", label: "胸围", unit: "cm", placeholder: "如 95", min: 50, max: 200 },
	{ key: "waist_cm", label: "腰围", unit: "cm", placeholder: "如 80", min: 30, max: 200 },
	{ key: "hip_cm", label: "臀围", unit: "cm", placeholder: "如 92", min: 50, max: 200 },
	{ key: "arm_cm", label: "臂围", unit: "cm", placeholder: "如 32", min: 15, max: 80 },
	{ key: "thigh_cm", label: "大腿围", unit: "cm", placeholder: "如 55", min: 20, max: 100 },
	{ key: "calf_cm", label: "小腿围", unit: "cm", placeholder: "如 36", min: 15, max: 80 },
];

/* ---- 状态栏 & 胶囊按钮适配（微信 / APK 兼容） ---- */
const headStyle = computed(() => {
	const sys = uni.getSystemInfoSync();
	const statusBarHeight = sys.statusBarHeight || 0;
	try {
		// #ifdef MP-WEIXIN
		const menu = uni.getMenuButtonBoundingClientRect();
		if (menu && menu.bottom) {
			const navHeight = menu.bottom + 8;
			const padRight = sys.windowWidth - menu.left + 12;
			return {
				paddingTop: statusBarHeight + "px",
				height: navHeight - statusBarHeight + "px",
				lineHeight: menu.height + "px",
				paddingLeft: "20px",
				paddingRight: padRight + "px",
			};
		}
		// #endif
		return {
			paddingTop: statusBarHeight + "px",
			height: "44px",
			lineHeight: "44px",
			paddingLeft: "20px",
			paddingRight: "20px",
		};
	} catch (e) {
		return {
			paddingTop: statusBarHeight + "px",
			height: "44px",
			lineHeight: "44px",
			paddingLeft: "20px",
			paddingRight: "20px",
		};
	}
});

/* ---- 日期工具 ---- */
function pad(n) {
	return String(n).padStart(2, "0");
}
function dateKeyOf(date) {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
const now = new Date();
const todayKey = dateKeyOf(now);
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function weekdayOf(dateText) {
	const [year, month, day] = String(dateText).split("-").map(Number);
	const date = new Date(year, month - 1, day);
	return Number.isNaN(date.getTime()) ? "" : WEEKDAYS[date.getDay()];
}

/* ---- 数据加载 ---- */
const records = ref([]);
const loading = ref(false);

async function loadRecords() {
	loading.value = true;
	try {
		const result = await queryBodyMetricsByRange("2000-01-01", todayKey);
		records.value = Array.isArray(result?.records) ? result.records : [];
	} catch (_) {
		records.value = [];
	} finally {
		loading.value = false;
	}
}

// onShow 同时覆盖首次进入与从其他页面返回的场景
onShow(() => {
	isDark.value = getTheme() === "dark";
	pageThemeClass.value = getCurrentProfileThemeClass();
	loadRecords();
});

const latest = computed(() =>
	records.value.length ? records.value[records.value.length - 1] : null,
);

/* ---- 指标展示 ---- */
function formatNumber(value, digits = 1) {
	if (typeof value !== "number" || Number.isNaN(value)) return "--";
	return String(Number(value.toFixed(digits)));
}

function metricChips(record) {
	if (!record) return [];
	const chips = [];
	if (record.weight_kg != null) {
		chips.push({ key: "weight", label: "体重", value: `${formatNumber(record.weight_kg)}kg` });
	}
	if (record.body_fat_pct != null) {
		chips.push({ key: "fat", label: "体脂率", value: `${formatNumber(record.body_fat_pct)}%` });
	}
	if (record.bmi != null) {
		chips.push({ key: "bmi", label: "BMI", value: formatNumber(record.bmi) });
	}
	if (record.muscle_mass_kg != null) {
		chips.push({ key: "muscle", label: "肌肉量", value: `${formatNumber(record.muscle_mass_kg)}kg` });
	}
	if (record.water_pct != null) {
		chips.push({ key: "water", label: "水分率", value: `${formatNumber(record.water_pct)}%` });
	}
	if (record.visceral_fat_level != null) {
		chips.push({ key: "visceral", label: "内脏脂肪", value: formatNumber(record.visceral_fat_level) });
	}
	if (record.bmr_kcal != null) {
		chips.push({ key: "bmr", label: "基础代谢", value: `${record.bmr_kcal}kcal` });
	}
	if (record.height_cm != null) {
		chips.push({ key: "height", label: "身高", value: `${formatNumber(record.height_cm)}cm` });
	}
	if (record.chest_cm != null) {
		chips.push({ key: "chest", label: "胸围", value: `${formatNumber(record.chest_cm)}cm` });
	}
	if (record.waist_cm != null) {
		chips.push({ key: "waist", label: "腰围", value: `${formatNumber(record.waist_cm)}cm` });
	}
	if (record.hip_cm != null) {
		chips.push({ key: "hip", label: "臀围", value: `${formatNumber(record.hip_cm)}cm` });
	}
	if (record.arm_cm != null) {
		chips.push({ key: "arm", label: "臂围", value: `${formatNumber(record.arm_cm)}cm` });
	}
	if (record.thigh_cm != null) {
		chips.push({ key: "thigh", label: "大腿围", value: `${formatNumber(record.thigh_cm)}cm` });
	}
	if (record.calf_cm != null) {
		chips.push({ key: "calf", label: "小腿围", value: `${formatNumber(record.calf_cm)}cm` });
	}
	return chips;
}

const latestChips = computed(() => metricChips(latest.value));

function recordChips(record) {
	return metricChips(record);
}

/* ---- 历史分组（日期倒序，同一天内新的在前） ---- */
const groups = computed(() => {
	const map = {};
	records.value.forEach((record) => {
		const key = record.date || "";
		if (!key) return;
		if (!map[key]) map[key] = [];
		map[key].push(record);
	});
	return Object.keys(map)
		.sort((a, b) => b.localeCompare(a))
		.map((date) => ({
			date,
			weekday: weekdayOf(date),
			records: map[date].slice().reverse(),
		}));
});

/* ---- 趋势 ---- */
const TREND_METRICS = [
	{ key: "weight_kg", label: "体重", unit: "kg", color: "#FF6B6B" },
	{ key: "body_fat_pct", label: "体脂率", unit: "%", color: "#FF9800" },
	{ key: "bmi", label: "BMI", unit: "", color: "#4A90D9" },
	{ key: "chest_cm", label: "胸围", unit: "cm", color: "#E85D75" },
	{ key: "waist_cm", label: "腰围", unit: "cm", color: "#4CAF50" },
	{ key: "hip_cm", label: "臀围", unit: "cm", color: "#9C27B0" },
	{ key: "arm_cm", label: "臂围", unit: "cm", color: "#00ACC1" },
	{ key: "thigh_cm", label: "大腿围", unit: "cm", color: "#8D6E63" },
	{ key: "calf_cm", label: "小腿围", unit: "cm", color: "#607D8B" },
];

function trendPointsOf(metric) {
	return records.value
		.filter((record) => typeof record[metric.key] === "number")
		.map((record) => ({
			id: record.id,
			date: record.date,
			value: record[metric.key],
		}));
}

const trendKey = ref("weight_kg");
const trendOptions = computed(() =>
	TREND_METRICS.filter((metric) => trendPointsOf(metric).length > 0),
);
const activeTrend = computed(
	() => trendOptions.value.find((metric) => metric.key === trendKey.value) || trendOptions.value[0] || TREND_METRICS[0],
);
const trendPoints = computed(() => trendPointsOf(activeTrend.value).slice(-30));

/* ---- 表单 ---- */
const showForm = ref(false);
const editingId = ref(0);
const saving = ref(false);

function emptyForm() {
	const values = { date: todayKey, note: "" };
	METRIC_FIELDS.forEach((field) => {
		values[field.key] = "";
	});
	return values;
}

function formValuesFrom(record) {
	const values = emptyForm();
	if (!record) return values;
	values.date = record.date || todayKey;
	values.note = record.note || "";
	METRIC_FIELDS.forEach((field) => {
		const value = record[field.key];
		values[field.key] = value == null ? "" : String(value);
	});
	return values;
}

const form = ref(emptyForm());

function openCreate() {
	// 新增时用上一次记录预填，常见场景只需改体重就能保存
	editingId.value = 0;
	form.value = formValuesFrom(latest.value);
	form.value.date = todayKey;
	form.value.note = "";
	showForm.value = true;
}

function openEdit(record) {
	editingId.value = record.id;
	form.value = formValuesFrom(record);
	showForm.value = true;
}

function closeForm() {
	if (saving.value) return;
	showForm.value = false;
}

function onDateChange(event) {
	form.value.date = event.detail.value;
}

const bmiPreview = computed(() => {
	const weight = Number(form.value.weight_kg);
	const height = Number(form.value.height_cm);
	if (!Number.isFinite(weight) || !Number.isFinite(height) || weight <= 0 || height <= 0) {
		return "";
	}
	const bmi = weight / Math.pow(height / 100, 2);
	return bmi.toFixed(1);
});

/** 把表单解析为接口载荷：空字符串 → null（后端据此清空或视为未测） */
function buildPayload() {
	const payload = { date: form.value.date, note: form.value.note.trim() };
	let filled = 0;
	for (const field of METRIC_FIELDS) {
		const raw = String(form.value[field.key] ?? "").trim();
		if (raw === "") {
			payload[field.key] = null;
			continue;
		}
		const value = Number(raw);
		if (!Number.isFinite(value)) {
			return { error: `${field.label}请输入数字` };
		}
		if (field.integer && !Number.isInteger(value)) {
			return { error: `${field.label}请输入整数` };
		}
		if (value < field.min || value > field.max) {
			const unit = field.unit === "等级" ? "" : field.unit;
			return { error: `${field.label}需在 ${field.min}–${field.max}${unit} 之间` };
		}
		payload[field.key] = value;
		filled += 1;
	}
	if (!filled) {
		return { error: "至少填写一项指标" };
	}
	return { payload };
}

async function handleSave() {
	if (saving.value) return;
	const { payload, error } = buildPayload();
	if (error) {
		uni.showToast({ title: error, icon: "none" });
		return;
	}

	saving.value = true;
	try {
		if (editingId.value) {
			await updateBodyMetric(editingId.value, payload);
		} else {
			await createBodyMetric(payload);
		}
		uni.showToast({ title: "已保存", icon: "success" });
		showForm.value = false;
		loadRecords();
	} catch (_) {
		// 错误提示已由 request 层处理
	} finally {
		saving.value = false;
	}
}

function handleDelete() {
	uni.showModal({
		title: "删除记录",
		content: "确定删除这条身体数据吗？",
		success: async (res) => {
			if (!res.confirm) return;
			try {
				await deleteBodyMetric(editingId.value);
				uni.showToast({ title: "已删除", icon: "success" });
				showForm.value = false;
				loadRecords();
			} catch (_) { }
		},
	});
}

function goBack() {
	uni.navigateBack();
}
</script>

<style lang="scss" scoped>
.body-page {
	min-height: 100vh;
	padding-bottom: 80rpx;
	background: linear-gradient(180deg,
			var(--theme-page-top) 0%,
			var(--theme-page-mid) 220rpx,
			var(--theme-page-bottom) 100%);
}

.body-dark {
	background: linear-gradient(180deg,
			var(--theme-page-top-dark) 0%,
			var(--theme-page-mid-dark) 220rpx,
			var(--theme-page-bottom-dark) 100%);
}

/* ---- 头部 ---- */
.body-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 12rpx;
}

.head-back {
	font-size: 52rpx;
	font-weight: 200;
	color: #1a1a1a;
	width: 60rpx;
	text-align: center;
}

.body-dark .head-back {
	color: #e5e5e7;
}

.head-title {
	font-size: 34rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.body-dark .head-title {
	color: #e5e5e7;
}

.head-action {
	font-size: 28rpx;
	font-weight: 600;
	color: var(--theme-primary-strong);
	width: 60rpx;
	text-align: center;
}

.body-dark .head-action {
	color: var(--theme-primary);
}

/* ---- 卡片底座 ---- */
.card {
	margin: 0 24rpx 20rpx;
	padding: 28rpx;
	background: rgba(255, 255, 255, 0.92);
	border: 1px solid rgba(255, 255, 255, 0.72);
	border-radius: 28rpx;
	box-shadow: 0 16rpx 36rpx rgba(31, 47, 70, 0.08);
}

.body-dark .card {
	background: rgba(37, 39, 46, 0.96);
	border-color: rgba(255, 255, 255, 0.06);
	box-shadow: 0 16rpx 36rpx rgba(0, 0, 0, 0.26);
}

/* ---- 最新数据 ---- */
.summary-card {
	background: linear-gradient(135deg, var(--theme-card-start) 0%, var(--theme-card-end) 100%);
}

.body-dark .summary-card {
	background: linear-gradient(135deg, var(--theme-card-start-dark) 0%, var(--theme-card-end-dark) 100%);
}

.summary-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.summary-title-wrap {
	display: flex;
	align-items: center;
	gap: 12rpx;
}

.summary-title {
	font-size: 30rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.body-dark .summary-title {
	color: #e5e5e7;
}

.summary-date {
	font-size: 24rpx;
	color: #8a8f99;
}

.body-dark .summary-date {
	color: #8e8e93;
}

.summary-grid {
	display: flex;
	flex-wrap: wrap;
	margin-top: 20rpx;
}

.summary-item {
	width: 33.33%;
	padding: 12rpx 0;
	display: flex;
	flex-direction: column;
}

.summary-value {
	font-size: 34rpx;
	font-weight: 700;
	color: var(--theme-primary-strong);
	line-height: 1.2;
}

.body-dark .summary-value {
	color: var(--theme-primary);
}

.summary-label {
	font-size: 22rpx;
	color: #8a8f99;
	margin-top: 6rpx;
}

.body-dark .summary-label {
	color: #8e8e93;
}

/* ---- 趋势 ---- */
.trend-chips {
	display: flex;
	flex-wrap: wrap;
	gap: 16rpx;
	margin-bottom: 20rpx;
}

.trend-chip {
	font-size: 24rpx;
	color: #666;
	padding: 10rpx 28rpx;
	border-radius: 999rpx;
	border: 2rpx solid var(--theme-ring);
	background: #f8fafc;
}

.body-dark .trend-chip {
	color: #c7c7cc;
	border-color: #48484a;
	background: #2c2c2e;
}

.trend-chip--active {
	color: #fff !important;
	background: var(--theme-primary) !important;
	border-color: var(--theme-primary) !important;
}

.trend-chart-wrap {
	display: flex;
	justify-content: center;
}

/* ---- 历史列表 ---- */
.history-group {
	margin-bottom: 8rpx;
}

.history-date-row {
	display: flex;
	align-items: baseline;
	gap: 12rpx;
	padding: 18rpx 32rpx 10rpx;
}

.history-date {
	font-size: 26rpx;
	font-weight: 600;
	color: var(--theme-primary-strong);
}

.body-dark .history-date {
	color: var(--theme-primary);
}

.history-weekday {
	font-size: 22rpx;
	color: #8a8f99;
}

.body-dark .history-weekday {
	color: #8e8e93;
}

.record-card {
	display: flex;
	align-items: center;
	padding: 24rpx 28rpx;
}

.record-main {
	flex: 1;
	min-width: 0;
}

.record-chips {
	display: flex;
	flex-wrap: wrap;
	gap: 12rpx;
}

.record-chip {
	display: flex;
	align-items: baseline;
	gap: 6rpx;
	padding: 8rpx 16rpx;
	border-radius: 14rpx;
	background: var(--theme-soft-bg);
}

.body-dark .record-chip {
	background: var(--theme-soft-bg-dark);
}

.record-chip-label {
	font-size: 20rpx;
	color: #8a8f99;
}

.body-dark .record-chip-label {
	color: #8e8e93;
}

.record-chip-value {
	font-size: 24rpx;
	font-weight: 600;
	color: #1a1a1a;
}

.body-dark .record-chip-value {
	color: #e5e5e7;
}

.record-note {
	display: block;
	margin-top: 12rpx;
	font-size: 22rpx;
	color: #8a8f99;
}

.body-dark .record-note {
	color: #8e8e93;
}

.record-arrow {
	font-size: 36rpx;
	color: var(--theme-primary);
	margin-left: 16rpx;
}

/* ---- 空状态 ---- */
.empty-card {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	padding: 36rpx 30rpx;
}

.empty-title {
	font-size: 30rpx;
	font-weight: 600;
	color: #1a1a1a;
}

.body-dark .empty-title {
	color: #e5e5e7;
}

.empty-desc {
	margin-top: 10rpx;
	font-size: 24rpx;
	line-height: 1.6;
	color: #8a8f99;
}

.body-dark .empty-desc {
	color: #8e8e93;
}

.empty-btn {
	margin-top: 24rpx;
	padding: 16rpx 48rpx;
	font-size: 26rpx;
	font-weight: 600;
	color: #fff;
	border-radius: 999rpx;
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	box-shadow: 0 12rpx 24rpx var(--theme-ring);
}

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
