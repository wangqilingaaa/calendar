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
		<app-update-modal />
	</view>
</template>

<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { onShow } from "@dcloudio/uni-app";
import {
	getMonthData,
	DATE_STATUSES,
	PERSONS,
	EVENT_TYPES,
} from "@/store/calendar.js";
import {
	loadPersons,
	findPersonById,
	normalizePersonId,
	toPersonPayload,
} from "@/store/persons.js";
import { getTheme } from "@/store/theme.js";
import { createDiary } from "@/api/diary.js";
import { getSpeechRecognitionManager, parseDiaryByText } from "@/api/ai.js";
import { getUser } from "@/store/auth.js";
import { getCurrentProfileThemeClass } from "@/store/profile-theme.js";
import { normalizeExerciseRemark } from "@/utils/exercise.js";
import AppIcon from "@/components/app-icon/index.vue";
import PageHeader from "@/components/page-header/index.vue";
import DateDetailModal from "@/components/date-detail-modal/index.vue";
import AiInputModal from "@/components/ai-input-modal/index.vue";
import AppUpdateModal from "@/components/app-update-modal/index.vue";
import { checkForUpdate, markUpdatePage } from "@/utils/app-update.js";

const now = new Date();
const currentYear = ref(now.getFullYear());
const currentMonth = ref(now.getMonth());
const weekdays = ["一", "二", "三", "四", "五", "六", "日"];
const WEEKDAY_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/* 今日速览最多直接列出的条数，其余收进「N 条记录 ›」 */
const TODAY_PREVIEW_LIMIT = 3;

/* ---- 主题 ---- */
const isDark = ref(getTheme() === "dark");
const pageThemeClass = ref(getCurrentProfileThemeClass());

/* 深浅色切换已移到「我的」页（偏好 → 深色模式），首页只负责读取并应用主题 */

/* ---- 动态人物列表（当前用户 + 绑定用户的 identity_tag） ---- */
const persons = ref(PERSONS); // 兜底：加载前用硬编码列表

// 首页是主入口，从“我的”页面修改性别/人物颜色返回时需要同步刷新。
onShow(async () => {
	isDark.value = getTheme() === "dark";
	pageThemeClass.value = getCurrentProfileThemeClass();
	// 标记栈顶页面，更新弹窗只在当前页面渲染
	markUpdatePage();
	// App 从后台回到前台时补一次更新检查；内部有 30 分钟节流，重复触发不会反复请求
	checkForUpdate();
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

/* ---- AI 语音录入 ---- */
const recording = ref(false);
const recordTip = ref("长按说话");
const recognitionManager = ref(null);
const recordStartTime = ref(0);
const longPressTriggered = ref(false);
const aiModalVisible = ref(false);

onMounted(() => {
	// #ifdef MP-WEIXIN
	recognitionManager.value = getSpeechRecognitionManager();
	if (recognitionManager.value) {
		recognitionManager.value.onStop((res) => {
			if (!recording.value) return;
			recording.value = false;
			const duration = Date.now() - recordStartTime.value;
			if (duration < 500 || !res.result) {
				uni.showToast({ title: "说话时间太短", icon: "none" });
				return;
			}
			processAiText(res.result.trim());
		});
		recognitionManager.value.onError((err) => {
			recording.value = false;
			uni.showToast({
				title: "语音识别失败 " + (err.msg || ""),
				icon: "none",
				duration: 3000,
			});
		});
	}
	// #endif
});

async function startAiRecord() {
	let supported = false;

	// #ifdef MP-WEIXIN
	supported = true;
	try {
		await uni.authorize({ scope: "scope.record" });
	} catch (e) {
		uni.showModal({
			title: "需要录音权限",
			content: "请在设置中允许使用麦克风",
			showCancel: false,
		});
		return;
	}

	if (!recognitionManager.value) {
		uni.showToast({ title: "语音识别未初始化", icon: "none" });
		return;
	}

	recording.value = true;
	recordTip.value = "松开结束";
	recordStartTime.value = Date.now();
	recognitionManager.value.start({ lang: "zh_CN" });
	// #endif

	if (!supported) {
		uni.showToast({ title: "当前平台暂不支持语音输入", icon: "none" });
	}
}

function stopAiRecord() {
	// #ifdef MP-WEIXIN
	if (recognitionManager.value) {
		recognitionManager.value.stop();
	}
	// #endif
}

function handleAiLongPress() {
	longPressTriggered.value = true;
	startAiRecord();
}

function handleAiTouchEnd() {
	if (recording.value) {
		recordTip.value = "识别中...";
		stopAiRecord();
	}
}

function handleAiTap() {
	if (longPressTriggered.value) {
		longPressTriggered.value = false;
		return;
	}
	// 短按打开自定义文字输入弹窗
	aiModalVisible.value = true;
}

function closeAiModal() {
	aiModalVisible.value = false;
}

function handleAiConfirm(text) {
	aiModalVisible.value = false;
	if (text && text.trim()) {
		processAiText(text.trim());
	}
}

async function processAiText(text) {
	try {
		uni.showLoading({ title: "AI 解析中...", mask: true });
		const data = await parseDiaryByText(text, myTag, persons.value);
		uni.hideLoading();
		await executeAiAdd(data, text);
	} catch (e) {
		uni.hideLoading();
	}
}

// 将 AI 返回的人物标识解析为前端统一使用的数据库 person id
function resolvePerson(raw) {
	if (!raw) return "both";
	const text = String(raw).trim();
	// 「我 / 自己 / me」统一映射到当前登录用户身份
	if (text === "我" || text === "自己" || text.toLowerCase() === "me")
		return myPersonId;
	// 其余入口统一在边界层归一化为数据库 id，业务主链路只继续使用 id。
	return normalizePersonId(text, persons.value);
}

async function executeAiAdd(data, originalText) {
	if (!data || !data.date || !data.event) {
		uni.showModal({
			title: "AI 解析不完整",
			content: "未返回日期或事件，请换个说法试试",
			showCancel: false,
		});
		return;
	}

	// person：先统一归一化为前端数据库 id，再转换为接口提交值。
	const personId = resolvePerson(data.person);
	const person = toPersonPayload(personId, persons.value);

	// event 必须是已定义的事件类型中文名
	const type = EVENT_TYPES.find((item) => item.name === data.event);
	if (!type) {
		uni.showModal({
			title: "事件类型不支持",
			content: `AI 返回 "${data.event}"，不在支持列表中`,
			showCancel: false,
		});
		return;
	}

	try {
		uni.showLoading({ title: "添加中...", mask: true });
		const rawRemark = data.event_remark || originalText || "";
		await createDiary({
			date: data.date,
			person,
			event: data.event,
			// AI 返回的运动备注格式不固定，入库前统一成「动作 · N组×M次 · Xkg · 备注」
			eventRemark:
				type.id === "exercise"
					? normalizeExerciseRemark(rawRemark)
					: rawRemark,
			attachments: Array.isArray(data.attachments)
				? data.attachments
				: [],
		});
		uni.hideLoading();
		uni.showToast({ title: "添加成功", icon: "success" });
		await refreshCalendar();
	} catch (e) {
		uni.hideLoading();
	}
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

/* ---- 状态栏 & 胶囊按钮适配（微信 / APK 兼容） ---- */
/* 状态栏 / 胶囊适配已统一由 components/page-header 承担 */
// 顶部图标按钮跟随正文色（与 page-header 内部图标一致）
const navIconColor = computed(() => (isDark.value ? "#ececf1" : "#1a1a1a"));

/* ====== 工具 ====== */
function pad2(n) {
	return String(n).padStart(2, "0");
}

/** 把 #RRGGBB 转成带透明度的 rgba，用于状态底色、类型图标底色 */
function withAlpha(hex, alpha) {
	if (!hex || hex[0] !== "#" || hex.length !== 7) return "";
	const r = parseInt(hex.slice(1, 3), 16);
	const g = parseInt(hex.slice(3, 5), 16);
	const b = parseInt(hex.slice(5, 7), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/* ====== 生成日历网格 ====== */
const gridCells = ref([]);
const monthDataRef = ref({}); // 缓存当月数据

async function buildGrid() {
	const year = currentYear.value;
	const month = currentMonth.value;
	const today = new Date();
	const todayKeyStr = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;

	const firstDay = new Date(year, month, 1).getDay();
	const startOffset = firstDay === 0 ? 6 : firstDay - 1;
	const daysInMonth = new Date(year, month + 1, 0).getDate();
	const daysInPrevMonth = new Date(year, month, 0).getDate();

	const monthData = await getMonthData(year, month);
	monthDataRef.value = monthData;

	const cells = [];
	// 按当月实际需要渲染 5 或 6 行，不再固定 42 格
	const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

	for (let i = 0; i < totalCells; i++) {
		let day;
		let isCurrentMonthCell;
		let dateYear;
		let dateMonth;

		if (i < startOffset) {
			day = daysInPrevMonth - startOffset + i + 1;
			isCurrentMonthCell = false;
			dateYear = month === 0 ? year - 1 : year;
			dateMonth = month === 0 ? 11 : month - 1;
		} else if (i - startOffset >= daysInMonth) {
			day = i - startOffset - daysInMonth + 1;
			isCurrentMonthCell = false;
			dateYear = month === 11 ? year + 1 : year;
			dateMonth = month === 11 ? 0 : month + 1;
		} else {
			day = i - startOffset + 1;
			isCurrentMonthCell = true;
			dateYear = year;
			dateMonth = month;
		}

		const key = `${dateYear}-${pad2(dateMonth + 1)}-${pad2(day)}`;
		const data = monthData[key];
		const status = data?.status?.status;

		const statusDef = status
			? DATE_STATUSES.find((item) => item.id === status) ||
			DATE_STATUSES[0]
			: DATE_STATUSES[0];

		const personSet = new Set();
		if (data) {
			data.events.forEach((event) => {
				const personId = normalizePersonId(
					event.person || "both",
					persons.value,
				);
				personSet.add(personId);
			});
		}

		const personDots = [...personSet].map((personId) => {
			const person = findPersonById(personId, persons.value);
			return person ? { color: person.color } : { color: "#9B59B6" };
		});

		cells.push({
			year: dateYear,
			month: dateMonth,
			day,
			isCurrentMonth: isCurrentMonthCell,
			isToday: key === todayKeyStr,
			key,
			status: status || "normal",
			// 状态只用整格浅色底表示，不再叠加角标 / 底部横条
			statusSoft:
				statusDef.color !== "transparent"
					? withAlpha(statusDef.color, 0.12)
					: "",
			personDots,
		});
	}

	gridCells.value = cells;
}

/* ====== 今日速览 ====== */
const todayKey = computed(() => {
	const t = new Date();
	return `${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`;
});

const todayLabel = computed(() => {
	const t = new Date();
	return `${t.getMonth() + 1}月${t.getDate()}日 ${WEEKDAY_NAMES[t.getDay()]}`;
});

const todayEvents = computed(() => {
	if (!isCurrentMonth.value) return [];
	const data = monthDataRef.value[todayKey.value];
	return data ? data.events : [];
});

/**
 * 今日速览条目：合并规则与日期详情弹窗保持一致
 * （可计数类型按 类型|人物|备注 合并，结构化健身记录每条独立）。
 */
const todayEventViews = computed(() => {
	const merged = [];
	const typeMap = {};

	todayEvents.value.forEach((event) => {
		const personId = normalizePersonId(event.person || "both", persons.value);
		if (event.source === "gym") {
			merged.push({ ...event, person: personId, count: 0 });
			return;
		}
		const type = EVENT_TYPES.find((item) => item.id === event.type);
		if (type && type.countable) {
			const key = `${event.type}|${personId}|${event.title}`;
			if (typeMap[key]) {
				typeMap[key].count += 1;
			} else {
				typeMap[key] = { ...event, person: personId, count: 1 };
			}
		} else {
			merged.push({ ...event, person: personId, count: 0 });
		}
	});

	Object.values(typeMap).forEach((value) => merged.push(value));
	merged.sort((a, b) => a.type.localeCompare(b.type));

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
	const key = `${selectedDate.value.year}-${pad2(selectedDate.value.month + 1)}-${pad2(selectedDate.value.day)}`;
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
