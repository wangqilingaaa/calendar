<template>
	<view class="body-page" :class="[pageThemeClass, { 'body-dark': isDark }]">
		<!-- 头部 -->
		<page-header title="身体数据" right-text="记录" @back="goBack" @right-tap="openCreate" />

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
		<body-metrics-form :visible="showForm" :record="editingRecord" :prefill="latest" :today-key="todayKey"
			:saving="saving" @close="closeForm" @submit="handleSave" @delete="handleDelete" />
	</view>
</template>

<script setup>
import { ref, computed } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { usePageTheme } from "@/composables/use-page-theme.js";
import AppIcon from "@/components/common/app-icon/index.vue";
import PageHeader from "@/components/common/page-header/index.vue";
import TrendLineChart from "@/components/common/trend-line-chart/index.vue";
import BodyMetricsForm from "@/components/body/body-metrics-form/index.vue";
import { formatDateKey } from "@/utils/date.js";
import {
	buildBodyHistoryGroups,
	buildBodyMetricChips,
	buildBodyTrend,
} from "@/selectors/body-stats.js";
import {
	queryBodyMetricsByRange,
	createBodyMetric,
	updateBodyMetric,
	deleteBodyMetric,
} from "@/api/body-metrics.js";

const { isDark, pageThemeClass } = usePageTheme();

const now = new Date();
const todayKey = formatDateKey(now);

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
	loadRecords();
});

const latest = computed(() =>
	records.value.length ? records.value[records.value.length - 1] : null,
);

/* ---- 指标展示 ---- */
const latestChips = computed(() => buildBodyMetricChips(latest.value));

function recordChips(record) {
	return buildBodyMetricChips(record);
}

/* ---- 历史分组 / 趋势：统一由 selectors/body-stats.js 计算 ---- */
const groups = computed(() => buildBodyHistoryGroups(records.value));

const trendKey = ref("weight_kg");
const trend = computed(() => buildBodyTrend(records.value, trendKey.value));
const trendOptions = computed(() => trend.value.options);
const activeTrend = computed(() => trend.value.activeMetric);
const trendPoints = computed(() => trend.value.points);

/* ---- 新增 / 编辑 / 删除 ---- */
const showForm = ref(false);
const editingId = ref(0);
const editingRecord = ref(null);
const saving = ref(false);

function openCreate() {
	editingId.value = 0;
	editingRecord.value = null;
	showForm.value = true;
}

function openEdit(record) {
	editingId.value = record.id;
	editingRecord.value = record;
	showForm.value = true;
}

function closeForm() {
	if (saving.value) return;
	showForm.value = false;
}

async function handleSave(payload) {
	if (saving.value) return;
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
			} catch (_) {}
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
/* ---- 头部 ---- */
/* 页面头部已统一由 components/page-header 承担 */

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

</style>
