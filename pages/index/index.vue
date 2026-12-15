<template>
	<view class="calendar-page" :class="[pageThemeClass, { 'theme-dark': isDark }]">
		<!-- ====== 顶部栏：月份标题组 + 月份切换 + 三个入口 ====== -->
		<page-header :show-back="false">
			<template #left>
				<view class="month-lockup">
					<text class="ml-month">{{ currentMonth + 1 }}月</text>
					<text class="ml-year">{{ currentYear }}</text>
				</view>
				<view class="month-switch">
					<text class="ms-btn" @tap="prevMonth">‹</text>
					<text class="ms-btn" @tap="nextMonth">›</text>
				</view>
			</template>
			<template #right>
				<view class="nav-icon" @tap="goToMeal">
					<app-icon name="eat" :size="38" :color="navIconColor" />
				</view>
				<view class="nav-icon" @tap="goToStats">
					<app-icon name="statistics" :size="38" :color="navIconColor" />
				</view>
				<view class="nav-icon" @tap="goToUser">
					<app-icon name="both" :size="38" :color="navIconColor" />
				</view>
			</template>
		</page-header>

		<view class="page-scroll">
			<!-- ====== 月历卡片：每格只有日期数字 + 人物色点 ====== -->
			<view class="cal-card">
				<view class="weekday-row">
					<text v-for="(wd, wi) in weekdays" :key="wd" class="weekday-cell"
						:class="{ 'weekday-weekend': wi > 4 }">{{ wd }}</text>
				</view>

				<view class="calendar-grid">
					<view v-for="(cell, idx) in gridCells" :key="idx" class="date-cell" :class="{
						'date-cell--other': !cell.isCurrentMonth,
						'date-cell--today': cell.isToday,
					}" @tap="selectDate(cell)">
						<!-- 状态色块：内缩一圈，和相邻格子之间留缝 -->
						<view v-if="cell.statusSoft" class="cell-bg" :style="{ backgroundColor: cell.statusSoft }"></view>
						<text class="date-num">{{ cell.day }}</text>
						<view class="person-dots">
							<view v-for="(d, di) in cell.personDots" :key="di" class="person-dot"
								:style="{ backgroundColor: d.color }"></view>
						</view>
					</view>
				</view>
			</view>

			<!-- ====== 今日速览（仅当前月显示） ====== -->
			<view v-if="isCurrentMonth" class="today-section">
				<view class="today-head">
					<text class="th-title">今天</text>
					<text class="th-sub">{{ todayLabel }}</text>
					<text v-if="todayEvents.length" class="th-more" @tap="openTodayModal">{{ todayEvents.length }} 条记录 ›</text>
				</view>

				<view v-if="todayEventViews.length" class="event-list">
					<view v-for="item in todayEventViews" :key="item.key" class="event-item" @tap="openTodayModal">
						<view class="ei-icon" :style="{ backgroundColor: item.softColor }">
							<app-icon :name="item.icon" :size="34" :color="item.color" />
						</view>
						<view class="ei-text">
							<text class="ei-title">{{ item.title }}</text>
							<text v-if="item.desc" class="ei-desc">{{ item.desc }}</text>
						</view>
						<view class="ei-who" :style="{ backgroundColor: item.personColor }"></view>
					</view>
				</view>

				<view v-else class="today-empty" @tap="openTodayModal">
					<text>今天还没有记录，按住下方按钮说一句</text>
				</view>
			</view>
		</view>

		<!-- ====== 底部：录音胶囊（非当前月时左侧出现「今天」） ====== -->
		<view class="dock">
			<view v-if="!isCurrentMonth" class="today-btn" @tap="goToday">
				<text>今天</text>
			</view>
			<view class="mic-capsule" :class="{ 'mic-capsule--recording': recording }" @tap="handleAiTap"
				@longpress="handleAiLongPress" @touchend="handleAiTouchEnd" @touchcancel="handleAiTouchEnd">
				<app-icon name="mic" :size="38" color="#fff" />
				<text class="mic-text">{{ recording ? '松开结束' : '按住说话' }}</text>
				<text v-if="!recording" class="mic-sub">轻点打字</text>
			</view>
		</view>

		<!-- ====== 录音中浮层 ====== -->
		<view v-if="recording" class="record-overlay">
			<view class="record-bubble">
				<view class="record-pulse">
					<view class="record-ring record-ring--1"></view>
					<view class="record-ring record-ring--2"></view>
					<app-icon name="mic" :size="72" color="#fff" />
				</view>
				<text class="record-text">{{ recordTip }}</text>
			</view>
		</view>

		<!-- ====== AI 文字输入弹窗 ====== -->
		<ai-input-modal :visible="aiModalVisible" :month-data="monthDataRef" @close="closeAiModal"
			@confirm="handleAiConfirm" />

		<!-- ====== 日期详情弹窗 ====== -->
		<date-detail-modal v-if="selectedDate" :year="selectedDate.year" :month="selectedDate.month" :day="selectedDate.day"
			:events="selectedEvents" :visible="modalVisible" :status="selectedDate.status" :persons="persons"
			@close="closeModal" @refresh="refreshCalendar" />

		<!-- ====== App 资源热更新弹窗（仅 App 端有更新时出现） ====== -->
		<app-update-host />
	</view>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { getMonthData } from "@/store/calendar.js";
import { DATE_STATUSES, EVENT_TYPES } from "@/constants/event-types.js";
import { LEGACY_PERSONS as PERSONS } from "@/constants/persons.js";
import { loadPersons, findPersonById } from "@/store/persons.js";
import { getUser } from "@/store/auth.js";
import {
	dateKey,
	formatMonthDay,
	todayKey as getTodayKey,
} from "@/utils/date.js";
import { withAlpha } from "@/utils/color.js";
import { mergeEventsForDisplay } from "@/selectors/event-view.js";
import { buildCalendarCells } from "@/selectors/calendar-grid.js";
import { processAiDiaryText } from "@/services/ai-entry.js";
import { useAiVoice } from "@/composables/use-ai-voice.js";
import { usePageTheme } from "@/composables/use-page-theme.js";
import AppIcon from "@/components/common/app-icon/index.vue";
import PageHeader from "@/components/common/page-header/index.vue";
import DateDetailModal from "@/components/calendar/date-detail-modal/index.vue";
import AiInputModal from "@/components/calendar/ai-input-modal/index.vue";
import AppUpdateHost from "@/components/app-update/host/index.vue";
import { syncUpdateHostOnShow } from "@/store/app-update.js";

const now = new Date();
const currentYear = ref(now.getFullYear());
const currentMonth = ref(now.getMonth());
const weekdays = ["一", "二", "三", "四", "五", "六", "日"];
const WEEKDAY_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/* 今日速览最多直接列出的条数，其余收进「N 条记录 ›」 */
const TODAY_PREVIEW_LIMIT = 3;

/* ---- 主题（usePageTheme 自动在 onShow 同步） ---- */
const { isDark, pageThemeClass } = usePageTheme();

/* ---- 动态人物列表（当前用户 + 绑定用户的 identity_tag） ---- */
const persons = ref(PERSONS); // 兜底：加载前用硬编码列表

// 首页是主入口，从“我的”页面修改性别/人物颜色返回时需要同步刷新。
onShow(async () => {
	// 标记栈顶页面并补一次更新检查（内部有 30 分钟节流，重复触发不会反复请求）
	syncUpdateHostOnShow();
	// 人物颜色支持本地自定义，返回首页时重新读取；
	// 仅在数据有变化时替换，避免无谓触发日历重新请求
	const next = await loadPersons();
	const changed =
		next.length !== persons.value.length ||
		next.some((person, i) => {
			const current = persons.value[i];
			if (!current) return true;
			return (
				String(current.id) !== String(person.id) ||
				String(current.identity_tag || current.name) !==
					String(person.identity_tag || person.name) ||
				current.color !== person.color
			);
		});
	if (changed) persons.value = next;
});

// 当前登录用户的身份标签仅用于 AI 语义理解；
// 前端内部的人物主键仍统一使用数据库 id。
const me = getUser();
const myTag = (me && (me.identity_tag || me.username)) || "我";
const myPersonId = (me && me.id) || "both";

/* ---- AI 语音 / 文字录入（语音生命周期在 composables/use-ai-voice.js，解析入库在 services/ai-entry.js） ---- */
const aiModalVisible = ref(false);

const { recording, recordTip, handleAiLongPress, handleAiTouchEnd, consumeAiTap } =
	useAiVoice({ onText: runAiEntry });

function handleAiTap() {
	// 长按刚结束时吞掉这次 tap，避免同时打开文字输入弹窗
	if (consumeAiTap()) aiModalVisible.value = true;
}

function closeAiModal() {
	aiModalVisible.value = false;
}

function handleAiConfirm(text) {
	aiModalVisible.value = false;
	if (text && text.trim()) {
		runAiEntry(text.trim());
	}
}

async function runAiEntry(text) {
	await processAiDiaryText(text, {
		myTag,
		persons: persons.value,
		myPersonId,
		onAdded: refreshCalendar,
	});
}

/* ---- 选中日期 ---- */
const selectedDate = ref(null);
const modalVisible = ref(false);

/* ---- 是否是当前月 ---- */
const isCurrentMonth = computed(() => {
	const today = new Date();
	return (
		currentYear.value === today.getFullYear() &&
		currentMonth.value === today.getMonth()
	);
});

// 顶部图标按钮跟随正文色（与 page-header 内部图标一致）
const navIconColor = computed(() => (isDark.value ? "#ececf1" : "#1a1a1a"));

/* ====== 生成日历网格 ====== */
const gridCells = ref([]);
const monthDataRef = ref({}); // 缓存当月数据
let gridSeq = 0;

async function buildGrid() {
	const seq = ++gridSeq;
	const year = currentYear.value;
	const month = currentMonth.value;
	const monthData = await getMonthData(year, month);
	// 期间切换了月份或人物列表已变化：丢弃过期结果
	if (seq !== gridSeq) return;
	monthDataRef.value = monthData;
	gridCells.value = buildCalendarCells({
		year,
		month,
		monthData,
		persons: persons.value,
	});
}

/* ====== 今日速览 ====== */
const todayKey = computed(() => getTodayKey());

const todayLabel = computed(() => {
	const t = new Date();
	return `${formatMonthDay(t)} ${WEEKDAY_NAMES[t.getDay()]}`;
});

const todayEvents = computed(() => {
	if (!isCurrentMonth.value) return [];
	const data = monthDataRef.value[todayKey.value];
	return data ? data.events : [];
});

/**
 * 今日速览条目：合并规则与日期详情弹窗共用 selectors/event-view.js
 * （可计数类型按 类型|人物|备注 合并，结构化健身记录每条独立）。
 */
const todayEventViews = computed(() => {
	const merged = mergeEventsForDisplay(todayEvents.value, persons.value);

	return merged.slice(0, TODAY_PREVIEW_LIMIT).map((ev) => {
		const type = EVENT_TYPES.find((item) => item.id === ev.type);
		const typeName = type ? type.name : "自定义";
		const color = type ? type.color : "#8E8E93";
		const person = findPersonById(ev.person, persons.value);
		// diaryToEvent 在没有备注时会用事件名兜底，这里去掉这层冗余
		const remark = ev.title && ev.title !== typeName ? ev.title : "";
		const countText = ev.count > 1 ? `×${ev.count}` : "";
		return {
			key: `${ev.source}-${ev.id}`,
			icon: ev.type,
			color,
			softColor: withAlpha(color, 0.12),
			title: typeName,
			desc: [countText, remark].filter(Boolean).join(" · "),
			personColor: person ? person.color : "#9B59B6",
		};
	});
});

/* ====== 选中日期的事件（从缓存取，不额外请求） ====== */
const selectedEvents = computed(() => {
	if (!selectedDate.value) return [];
	const key = dateKey(
		selectedDate.value.year,
		selectedDate.value.month,
		selectedDate.value.day,
	);
	const data = monthDataRef.value[key];
	return data ? data.events : [];
});

/* ====== 选择日期 ====== */
function selectDate(cell) {
	selectedDate.value = {
		year: cell.year,
		month: cell.month,
		day: cell.day,
		status: cell.status,
	};
	modalVisible.value = true;
}

/** 从「今日速览」进入今天的详情弹窗 */
function openTodayModal() {
	const t = new Date();
	const data = monthDataRef.value[todayKey.value];
	selectedDate.value = {
		year: t.getFullYear(),
		month: t.getMonth(),
		day: t.getDate(),
		status: data?.status?.status || "normal",
	};
	modalVisible.value = true;
}

function closeModal() {
	modalVisible.value = false;
}

async function refreshCalendar() {
	await buildGrid();
	// 同步更新弹窗日期状态，避免关闭重开后显示旧状态
	if (selectedDate.value) {
		const cell = gridCells.value.find(
			(item) =>
				item.year === selectedDate.value.year &&
				item.month === selectedDate.value.month &&
				item.day === selectedDate.value.day,
		);
		if (cell) {
			selectedDate.value = { ...selectedDate.value, status: cell.status };
		}
	}
}

/* ====== 月份切换 ====== */
function prevMonth() {
	if (currentMonth.value === 0) {
		currentYear.value--;
		currentMonth.value = 11;
	} else {
		currentMonth.value--;
	}
}

function nextMonth() {
	if (currentMonth.value === 11) {
		currentYear.value++;
		currentMonth.value = 0;
	} else {
		currentMonth.value++;
	}
}

function goToday() {
	const today = new Date();
	currentYear.value = today.getFullYear();
	currentMonth.value = today.getMonth();
}

function goToStats() {
	uni.navigateTo({ url: "/pages/statistics/index" });
}

function goToUser() {
	uni.navigateTo({ url: "/pages/user/index" });
}

function goToMeal() {
	uni.navigateTo({ url: "/pages/weekly-meal/index" });
}

watch([currentYear, currentMonth, persons], buildGrid, { immediate: true });
</script>

<style lang="scss" scoped>
/* ====== 根容器 ====== */
.calendar-page {
	--c-card: #ffffff;
	--c-text-1: #1a1a1a;
	--c-text-2: #6b6b76;
	--c-text-3: #a6a6b2;
	--c-line: rgba(0, 0, 0, 0.06);
	--c-item-shadow: 0 2rpx 6rpx rgba(0, 0, 0, 0.04);
	--c-card-shadow: 0 20rpx 60rpx rgba(60, 50, 110, 0.08);

	background: linear-gradient(180deg,
			var(--theme-page-top) 0%,
			var(--theme-page-mid) 220rpx,
			var(--theme-page-bottom) 100%);
	display: flex;
	flex-direction: column;
	height: 100vh;
	box-sizing: border-box;
	position: relative;
}

.calendar-page.theme-dark {
	--c-card: #221f29;
	--c-text-1: #ececf1;
	--c-text-2: #a09fae;
	--c-text-3: #6f6e7c;
	--c-line: rgba(255, 255, 255, 0.08);
	--c-item-shadow: none;
	--c-card-shadow: 0 20rpx 60rpx rgba(0, 0, 0, 0.35);

	background: linear-gradient(180deg,
			var(--theme-page-top-dark) 0%,
			var(--theme-page-mid-dark) 220rpx,
			var(--theme-page-bottom-dark) 100%);
}

/* ====== 顶部栏 ====== */
/* 页面头部已统一由 components/page-header 承担：
 * 左侧 slot 放月份标题组 + 月份切换，右侧 slot 放三个入口图标 */

.month-lockup {
	display: flex;
	align-items: baseline;
}

.ml-month {
	font-size: 52rpx;
	font-weight: 800;
	color: var(--c-text-1);
	line-height: 1;
}

.ml-year {
	margin-left: 12rpx;
	font-size: 26rpx;
	font-weight: 600;
	color: var(--c-text-3);
	line-height: 1;
}

.month-switch {
	display: flex;
	align-items: center;
	margin-left: 8rpx;
}

.ms-btn {
	width: 56rpx;
	height: 56rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 36rpx;
	line-height: 1;
	color: var(--c-text-3);
}

.ms-btn:active {
	opacity: 0.6;
}

.nav-icon {
	width: 68rpx;
	height: 68rpx;
	display: flex;
	align-items: center;
	justify-content: center;
}

.nav-icon + .nav-icon {
	margin-left: 4rpx;
}

.nav-icon:active {
	opacity: 0.6;
}

/* ====== 可滚动内容区 ====== */
.page-scroll {
	flex: 1;
	min-height: 0;
	box-sizing: border-box;
	overflow-y: auto;
	-webkit-overflow-scrolling: touch;
	padding: 0 28rpx 200rpx;
	/* 安全区单独覆盖，避免 padding 简写里混 env() 在不支持时被整条丢弃 */
	padding-bottom: calc(200rpx + constant(safe-area-inset-bottom));
	padding-bottom: calc(200rpx + env(safe-area-inset-bottom));
}

/* ====== 月历卡片 ====== */
.cal-card {
	background: var(--c-card);
	border-radius: 48rpx;
	box-shadow: var(--c-card-shadow);
	/* 网格最后一行自带 8rpx margin-bottom，这里少给一点，保持上下视觉对称 */
	padding: 32rpx 20rpx 20rpx;
}

/* ====== 星期行 ====== */
.weekday-row {
	display: flex;
	margin-bottom: 16rpx;
}

.weekday-cell {
	flex: 1;
	text-align: center;
	font-size: 24rpx;
	color: var(--c-text-3);
	font-weight: 600;
}

.weekday-weekend {
	color: #ff2d55;
	opacity: 0.7;
}

/* ====== 日期网格 ====== */
/* 行距用 margin-bottom 而不是 flex 的 row-gap：老版本基础库对 flex gap 支持不一致 */
.calendar-grid {
	display: flex;
	flex-wrap: wrap;
}

/* ====== 日期单元格：只有日期数字 + 人物色点 ====== */
.date-cell {
	position: relative;
	width: 14.28%;
	height: 108rpx;
	margin-bottom: 8rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	border-radius: 28rpx;
}

/* 状态色块不铺满整格：左右各缩 8rpx、上下各缩 4rpx，
 * 相邻两天同为假期/重要时色块之间仍有 16rpx 缝隙，不会连成一片。 */
.cell-bg {
	position: absolute;
	left: 8rpx;
	right: 8rpx;
	top: 4rpx;
	bottom: 4rpx;
	border-radius: 22rpx;
}

.date-num {
	position: relative;
	font-size: 32rpx;
	color: var(--c-text-1);
	font-weight: 500;
	line-height: 1;
}

.date-cell--other .date-num {
	color: var(--c-text-3);
	opacity: 0.5;
}

/* 今天：主题色实心圆 */
.date-cell--today .date-num {
	width: 60rpx;
	height: 60rpx;
	border-radius: 50%;
	background: var(--theme-primary);
	color: #ffffff;
	font-weight: 700;
	display: flex;
	align-items: center;
	justify-content: center;
}

/* 人物色点：日期数字正下方一行 */
.person-dots {
	position: relative;
	display: flex;
	align-items: center;
	gap: 6rpx;
	height: 10rpx;
	margin-top: 10rpx;
}

.person-dot {
	width: 10rpx;
	height: 10rpx;
	border-radius: 50%;
}

/* ====== 今日速览 ====== */
.today-section {
	padding-top: 44rpx;
}

.today-head {
	display: flex;
	align-items: baseline;
	padding: 0 12rpx 24rpx;
}

.th-title {
	font-size: 30rpx;
	font-weight: 700;
	color: var(--c-text-1);
}

.th-sub {
	margin-left: 16rpx;
	font-size: 24rpx;
	color: var(--c-text-3);
}

.th-more {
	margin-left: auto;
	font-size: 24rpx;
	color: var(--c-text-3);
}

.event-list {
	display: flex;
	flex-direction: column;
	gap: 16rpx;
}

.event-item {
	display: flex;
	align-items: center;
	gap: 24rpx;
	padding: 26rpx 28rpx;
	background: var(--c-card);
	border-radius: 32rpx;
	box-shadow: var(--c-item-shadow);
}

.event-item:active {
	opacity: 0.75;
}

.ei-icon {
	width: 68rpx;
	height: 68rpx;
	border-radius: 22rpx;
	flex-shrink: 0;
	display: flex;
	align-items: center;
	justify-content: center;
}

.ei-text {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
}

.ei-title {
	font-size: 28rpx;
	font-weight: 600;
	color: var(--c-text-1);
	line-height: 1.3;
}

.ei-desc {
	margin-top: 4rpx;
	font-size: 24rpx;
	color: var(--c-text-2);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.ei-who {
	width: 14rpx;
	height: 14rpx;
	border-radius: 50%;
	flex-shrink: 0;
}

.today-empty {
	padding: 52rpx 32rpx;
	text-align: center;
	font-size: 26rpx;
	color: var(--c-text-3);
	border: 2rpx dashed var(--c-line);
	border-radius: 32rpx;
}

/* ====== 底部录音胶囊 ====== */
.dock {
	position: absolute;
	left: 0;
	right: 0;
	bottom: 0;
	box-sizing: border-box;
	display: flex;
	align-items: center;
	gap: 20rpx;
	padding: 0 36rpx 48rpx;
	/* 安全区单独覆盖，避免 padding 简写里混 env() 在不支持时被整条丢弃 */
	padding-bottom: calc(48rpx + constant(safe-area-inset-bottom));
	padding-bottom: calc(48rpx + env(safe-area-inset-bottom));
}

.today-btn {
	width: 96rpx;
	height: 96rpx;
	border-radius: 34rpx;
	flex-shrink: 0;
	background: var(--c-card);
	box-shadow: var(--c-card-shadow);
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 24rpx;
	font-weight: 700;
	color: var(--theme-primary-strong);
}

.theme-dark .today-btn {
	color: var(--theme-primary);
}

.today-btn:active {
	opacity: 0.75;
}

.mic-capsule {
	flex: 1;
	height: 104rpx;
	border-radius: 52rpx;
	background: linear-gradient(135deg, var(--theme-primary) 0%, var(--theme-secondary) 100%);
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 16rpx;
	box-shadow: 0 20rpx 48rpx var(--theme-ring);
	transition: transform 0.15s ease;
}

.mic-capsule:active {
	transform: scale(0.98);
}

.mic-capsule--recording {
	background: linear-gradient(135deg, #ff3b30 0%, #ff6b35 100%);
	box-shadow: 0 20rpx 48rpx rgba(255, 59, 48, 0.35);
}

.mic-text {
	font-size: 28rpx;
	font-weight: 600;
	color: #ffffff;
}

.mic-sub {
	font-size: 24rpx;
	color: rgba(255, 255, 255, 0.75);
}

/* ====== 录音中浮层 ====== */
.record-overlay {
	position: fixed;
	top: 0;
	right: 0;
	bottom: 0;
	left: 0;
	background: rgba(0, 0, 0, 0.55);
	z-index: 1000;
	display: flex;
	align-items: center;
	justify-content: center;
}

.record-bubble {
	width: 300rpx;
	height: 300rpx;
	border-radius: 40rpx;
	background: rgba(0, 0, 0, 0.65);
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
}

.record-pulse {
	position: relative;
	width: 140rpx;
	height: 140rpx;
	border-radius: 50%;
	background: #ff3b30;
	display: flex;
	align-items: center;
	justify-content: center;
}

.record-ring {
	position: absolute;
	top: 50%;
	left: 50%;
	width: 140rpx;
	height: 140rpx;
	border-radius: 50%;
	background: rgba(255, 59, 48, 0.45);
	transform: translate(-50%, -50%);
	animation: record-pulse 1.4s ease-out infinite;
}

.record-ring--2 {
	animation-delay: 0.7s;
}

@keyframes record-pulse {
	0% {
		width: 140rpx;
		height: 140rpx;
		opacity: 0.8;
	}

	100% {
		width: 260rpx;
		height: 260rpx;
		opacity: 0;
	}
}

.record-text {
	margin-top: 28rpx;
	font-size: 28rpx;
	font-weight: 500;
	color: #fff;
}
</style>
