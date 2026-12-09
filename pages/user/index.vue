<template>
	<view class="user-page" :class="[pageThemeClass, { 'user-dark': isDark }]">
		<!-- ====== 自定义导航栏 ====== -->
		<page-header title="我的" @back="goBack" />

		<!-- ====== 身份 Hero：头像 + 名字 + 标签 + 本月概览 ====== -->
		<view class="hero">
			<view class="hero-top">
				<view class="avatar">{{ userInitial }}</view>
				<view class="hero-main">
					<text class="hero-name">{{ userName }}</text>
					<view class="hero-sub">
						<text v-if="identityTag" class="chip">{{ identityTag }}</text>
						<text class="hero-meta">{{ bindingText }}</text>
					</view>
				</view>
				<view class="hero-edit" @tap="openEditProfile">
					<app-icon name="profile" :size="30" :color="themeColor" />
				</view>
			</view>

			<view class="hero-stats">
				<view class="stat">
					<text class="stat-num">{{ stats.monthDays }}</text>
					<text class="stat-label">本月记录</text>
				</view>
				<view class="stat">
					<text class="stat-num">{{ stats.monthEvents }}</text>
					<text class="stat-label">本月事件</text>
				</view>
				<view class="stat">
					<text class="stat-num">{{ stats.streak }}</text>
					<text class="stat-label">连续天数</text>
				</view>
			</view>
		</view>

		<!-- ====== 身体数据 ====== -->
		<view class="card body-card" @tap="goBodyPage">
			<view class="card-head">
				<text class="card-title">身体数据</text>
				<text class="card-link">查看趋势 ›</text>
			</view>

			<view v-if="latestBody" class="body-main">
				<view class="metrics">
					<view class="metric">
						<view class="metric-value">
							<text class="metric-num">{{ formatBodyNumber(latestBody.weight_kg) }}</text>
							<text v-if="hasNumber(latestBody.weight_kg)" class="metric-unit">kg</text>
						</view>
						<text class="metric-label">体重</text>
					</view>
					<view class="metric">
						<view class="metric-value">
							<text class="metric-num">{{ formatBodyNumber(latestBody.body_fat_pct) }}</text>
							<text v-if="hasNumber(latestBody.body_fat_pct)" class="metric-unit">%</text>
						</view>
						<text class="metric-label">体脂率</text>
					</view>
					<view class="metric">
						<view class="metric-value">
							<text class="metric-num">{{ formatBodyNumber(latestBody.bmi) }}</text>
						</view>
						<text class="metric-label">BMI</text>
					</view>
				</view>

				<view v-if="weightTrend.length" class="spark">
					<view v-for="(bar, index) in weightTrend" :key="index" class="spark-bar"
						:class="{ 'spark-bar--last': bar.last }" :style="{ height: bar.height + '%' }"></view>
				</view>

				<view class="body-foot">
					<text class="body-date">最近记录 {{ latestBody.date }}</text>
					<text v-if="weightDelta" class="body-delta">{{ weightDelta }}</text>
				</view>
			</view>

			<view v-else class="body-empty">
				<view class="body-empty-text">
					<text class="body-empty-title">还没有身体记录</text>
					<text class="body-empty-desc">记录体重、体脂、腰围，用来看变化趋势</text>
				</view>
				<text class="body-empty-action">去记录 ›</text>
			</view>
		</view>

		<!-- ====== 账号与关系 ====== -->
		<text class="group-title">账号与关系</text>
		<view class="card">
			<view class="row" @tap="openEditProfile">
				<view class="row-icon">
					<app-icon name="profile" :size="38" :color="themeColor" />
				</view>
				<text class="row-label">个人资料</text>
				<text class="row-value">{{ profileText }}</text>
				<text class="row-arrow">›</text>
			</view>
			<view class="row-divider"></view>

			<view class="row" @tap="goBindingPage">
				<view class="row-icon">
					<app-icon name="binding" :size="38" :color="themeColor" />
				</view>
				<text class="row-label">伴侣绑定</text>
				<text class="row-value">{{ bindingRowText }}</text>
				<text v-if="pendingIncomingCount" class="row-badge">{{ pendingIncomingCount }}</text>
				<text class="row-arrow">›</text>
			</view>
			<view class="row-divider"></view>

			<view class="row" @tap="goPersonColorPage">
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

		<!-- ====== 偏好 ====== -->
		<text class="group-title">偏好</text>
		<view class="card">
			<view class="row" @tap="toggleTheme">
				<view class="row-icon">
					<app-icon name="theme" :size="38" :color="themeColor" />
				</view>
				<text class="row-label">深色模式</text>
				<view class="switch" :class="{ 'switch--on': isDark }">
					<view class="switch-knob"></view>
				</view>
			</view>
			<view class="row-divider"></view>

			<view class="row" @tap="goMealPage">
				<view class="row-icon">
					<app-icon name="meal" :size="38" :color="themeColor" />
				</view>
				<text class="row-label">本周餐计划</text>
				<text class="row-arrow">›</text>
			</view>
		</view>

		<!-- ====== 退出登录（降权为一行文字） ====== -->
		<view class="logout" @tap="handleLogout">
			<text>退出登录</text>
		</view>
		<text class="version">王无敌的每日记录 · v{{ appVersion }}</text>
		<!-- 手动检查更新：App 端真实请求；小程序 / H5 无热更新能力，点击直接提示已是最新 -->
		<text class="check-update" :class="{ 'check-update--busy': checkingUpdate }" @tap="handleCheckUpdate">
			{{ checkingUpdate ? "检查中…" : "检查更新" }}
		</text>

		<app-update-modal />

		<!-- ====== 编辑资料：底部抽屉 ====== -->
		<view v-if="showEditProfile" class="mask" @tap="closeEditProfile">
			<view class="sheet" @tap.stop>
				<view class="sheet-bar"></view>
				<view class="sheet-head">
					<text class="sheet-side" @tap="closeEditProfile">取消</text>
					<text class="sheet-title">个人资料</text>
					<text class="sheet-side sheet-side--save" @tap="handleSaveProfile">保存</text>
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
	</view>
</template>

<script setup>
import { ref, computed } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { getUser, logout, updateUserFields } from "@/store/auth.js";
import { getTheme, setTheme } from "@/store/theme.js";
import { resolveProfileThemeClass } from "@/store/profile-theme.js";
import { buildPersons } from "@/store/persons.js";
import { getBindings } from "@/api/binding.js";
import { updateProfile } from "@/api/auth.js";
import { queryBodyMetricsByRange } from "@/api/body-metrics.js";
import { getMonthData } from "@/store/calendar.js";
import AppIcon from "@/components/app-icon/index.vue";
import PageHeader from "@/components/page-header/index.vue";
import AppUpdateModal from "@/components/app-update-modal/index.vue";
import { CURRENT_VERSION_NAME } from "@/utils/app-version.js";
import { manualCheckUpdate, markUpdatePage } from "@/utils/app-update.js";

/** 版本号统一取自 version.json，发版脚本会同步 manifest 与 version.json，不再手工维护 */
const appVersion = CURRENT_VERSION_NAME;

/** 手动检查更新进行中，用于禁用重复点击 */
const checkingUpdate = ref(false);

/**
 * 手动检查更新。
 * 必须强制检查：自动检查有 30 分钟节流和「连续失败 2 次跳过」的保护，
 * 用户主动点的时候应该真的发一次请求，否则会出现「点了没反应」的观感。
 */
async function handleCheckUpdate() {
	if (checkingUpdate.value) return;
	checkingUpdate.value = true;
	try {
		const result = await manualCheckUpdate();
		// 有更新时交给更新弹窗处理，这里不叠加 toast
		if (result.hasUpdate) return;
		if (result.failed) {
			uni.showToast({ title: "检查失败，请稍后重试", icon: "none" });
			return;
		}
		// 小程序 / H5 没有 wgt 热更新能力，统一按「已是最新」反馈，不暴露内部差异
		uni.showToast({ title: "已是最新版本", icon: "none" });
	} finally {
		checkingUpdate.value = false;
	}
}

/** 资料主题 → 图标主色：app-icon 需要具体色值，读不到 CSS 变量 */
const THEME_COLORS = {
	"theme-male": "#6B93D4",
	"theme-female": "#CA8CAB",
	"theme-neutral": "#8479D2",
};

const GENDER_OPTIONS = [
	{ label: "男", value: "男" },
	{ label: "女", value: "女" },
	{ label: "不设置", value: "" },
];

const isDark = ref(getTheme() === "dark");
const user = getUser() || {};
const userId = user.id || 0;
const userName = user.username || "未登录";
const userInitial = computed(() => (userName[0] || "U").toUpperCase());

/* ---- 身份标签 & 性别（响应式，改完立即切换主题） ---- */
const identityTag = ref(user.identity_tag || "");
const gender = ref(user.gender || "");

const pageThemeClass = computed(() => resolveProfileThemeClass(gender.value));
const themeColor = computed(
	() => THEME_COLORS[pageThemeClass.value] || THEME_COLORS["theme-neutral"],
);

/* ---- 状态栏 & 胶囊适配已统一由 components/page-header 承担 ---- */
const placeholderColor = computed(() => (isDark.value ? "#5b5766" : "#bfc2cb"));

/* ============ 日期工具 ============ */
function pad2(num) {
	return num < 10 ? "0" + num : String(num);
}

function keyOf(date) {
	return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/* ============ Hero 统计：本月记录 / 本月事件 / 连续天数 ============ */
const stats = ref({ monthDays: 0, monthEvents: 0, streak: 0 });

async function loadStats() {
	const now = new Date();
	const map = await getMonthData(now.getFullYear(), now.getMonth());

	let monthDays = 0;
	let monthEvents = 0;
	Object.keys(map).forEach((key) => {
		const events = (map[key] && map[key].events) || [];
		if (!events.length) return;
		monthDays += 1;
		monthEvents += events.length;
	});

	// 连续天数：从今天往前数；今天还没记录时从昨天起算，
	// 避免早上刚打开就显示 0。跨月部分没有拉数据，数到月底为止。
	const hasRecord = (offset) => {
		const day = new Date(
			now.getFullYear(),
			now.getMonth(),
			now.getDate() - offset,
		);
		if (day.getMonth() !== now.getMonth()) return false;
		const bucket = map[keyOf(day)];
		return !!(bucket && bucket.events && bucket.events.length);
	};

	let streak = 0;
	const startOffset = hasRecord(0) ? 0 : 1;
	for (let offset = startOffset; offset < 31; offset += 1) {
		if (!hasRecord(offset)) break;
		streak += 1;
	}

	stats.value = { monthDays, monthEvents, streak };
}

/* ============ 身体数据：最近一条 + 7 次体重趋势 ============ */
const bodyRecords = ref([]);

const latestBody = computed(() =>
	bodyRecords.value.length
		? bodyRecords.value[bodyRecords.value.length - 1]
		: null,
);

// 取最近 7 条有体重的记录，按 min-max 归一化成柱子高度（32%~100%）
const weightTrend = computed(() => {
	const list = bodyRecords.value
		.filter((item) => typeof item.weight_kg === "number")
		.slice(-7);
	if (list.length < 2) return [];

	const values = list.map((item) => item.weight_kg);
	const min = Math.min.apply(null, values);
	const max = Math.max.apply(null, values);
	return list.map((item, index) => ({
		height:
			max === min
				? 55
				: Math.round(32 + ((item.weight_kg - min) / (max - min)) * 68),
		last: index === list.length - 1,
	}));
});

// 与「距今 6 天以上」的最近一条体重比较，给出一周变化
const weightDelta = computed(() => {
	const list = bodyRecords.value.filter(
		(item) => typeof item.weight_kg === "number",
	);
	if (list.length < 2) return "";

	const latest = list[list.length - 1];
	const latestTime = new Date(latest.date).getTime();
	let base = null;
	for (let i = list.length - 2; i >= 0; i -= 1) {
		const gap =
			(latestTime - new Date(list[i].date).getTime()) / (24 * 60 * 60 * 1000);
		if (gap >= 6) {
			base = list[i];
			break;
		}
	}
	if (!base) return "";

	const diff = latest.weight_kg - base.weight_kg;
	if (Math.abs(diff) < 0.05) return "与上周持平";
	return `较上周 ${diff > 0 ? "↑" : "↓"}${Math.abs(diff).toFixed(1)}kg`;
});

async function loadBody() {
	const end = new Date();
	const start = new Date(
		end.getFullYear(),
		end.getMonth(),
		end.getDate() - 29,
	);
	try {
		const result = await queryBodyMetricsByRange(keyOf(start), keyOf(end));
		const list =
			result && Array.isArray(result.records) ? result.records.slice() : [];
		list.sort((a, b) => String(a.date).localeCompare(String(b.date)));
		bodyRecords.value = list;
	} catch (_) {
		bodyRecords.value = [];
	}
}

function hasNumber(value) {
	return typeof value === "number" && !Number.isNaN(value);
}

function formatBodyNumber(value) {
	if (!hasNumber(value)) return "—";
	return String(Number(value.toFixed(1)));
}

/* ============ 绑定关系 ============ */
const bindings = ref([]);
const colorPersons = ref([]);

const activeBindings = computed(() =>
	bindings.value.filter((item) => item.status === "active"),
);

const pendingIncomingCount = computed(
	() =>
		bindings.value.filter(
			(item) => item.status === "pending" && item.role === "receiver",
		).length,
);

const partnerNames = computed(() => activeBindings.value.map(partnerName));

// Hero 里的口语化描述
const bindingText = computed(() => {
	if (partnerNames.value.length) return `已和 ${partnerNames.value.join("、")} 绑定`;
	if (pendingIncomingCount.value) {
		return `${pendingIncomingCount.value} 条申请待处理`;
	}
	return "未绑定伴侣";
});

// 列表行里的短文案，避免和左侧「伴侣绑定」重复
const bindingRowText = computed(() => {
	if (partnerNames.value.length) return `已绑定 ${partnerNames.value.join("、")}`;
	if (pendingIncomingCount.value) return `${pendingIncomingCount.value} 条待处理`;
	return "未绑定";
});

const profileText = computed(() => {
	const parts = [identityTag.value, gender.value].filter(Boolean);
	return parts.length ? parts.join(" · ") : "未设置";
});

function partnerName(binding) {
	if (binding.partner_user) {
		return (
			binding.partner_user.identity_tag ||
			binding.partner_user.username ||
			"用户" + binding.partner_user_id
		);
	}
	return "用户" + (binding.partner_user_id || "?");
}

// 复用已拉取的绑定数据构建人物列表，避免为配色再请求一次 /binding
function refreshColorPersons() {
	colorPersons.value = buildPersons(bindings.value);
}

async function loadBindings() {
	try {
		const result = await getBindings();
		bindings.value = Array.isArray(result && result.list) ? result.list : [];
	} catch (_) {
		bindings.value = [];
	}
	refreshColorPersons();
}

/* ============ 编辑资料抽屉 ============ */
const showEditProfile = ref(false);
const editIdentityTag = ref("");
const editGender = ref("");

function openEditProfile() {
	editIdentityTag.value = identityTag.value;
	// 历史值可能不是「男/女/空」，统一归一化到分段控件的三档
	editGender.value = GENDER_OPTIONS.some((opt) => opt.value === gender.value)
		? gender.value
		: "";
	showEditProfile.value = true;
}

function closeEditProfile() {
	showEditProfile.value = false;
}

async function handleSaveProfile() {
	try {
		await updateProfile(userId, {
			identity_tag: editIdentityTag.value.trim(),
			gender: editGender.value,
		});
		identityTag.value = editIdentityTag.value.trim();
		gender.value = editGender.value;
		updateUserFields({
			identity_tag: identityTag.value,
			gender: gender.value,
		});
		// 身份标签变化后同步人物颜色区的展示名
		refreshColorPersons();
		showEditProfile.value = false;
		uni.showToast({ title: "修改成功", icon: "success" });
	} catch (_) {
		// 错误已在 request 层提示
	}
}

/* ============ 深色模式 ============ */
function toggleTheme() {
	isDark.value = !isDark.value;
	setTheme(isDark.value ? "dark" : "light");
}

/* ============ 跳转 & 退出 ============ */
function goBindingPage() {
	uni.navigateTo({ url: "/pages/binding/index" });
}

function goPersonColorPage() {
	uni.navigateTo({ url: "/pages/person-color/index" });
}

function goBodyPage() {
	uni.navigateTo({ url: "/pages/body/index" });
}

function goMealPage() {
	uni.navigateTo({ url: "/pages/weekly-meal/index" });
}

function goBack() {
	uni.navigateBack();
}

function handleLogout() {
	uni.showModal({
		title: "退出登录",
		content: "确定要退出吗？",
		success(res) {
			if (res.confirm) {
				logout();
				uni.reLaunch({ url: "/pages/login/index" });
			}
		},
	});
}

// onShow 覆盖首次进入，以及从身体 / 绑定 / 人物颜色等子页面返回的场景
onShow(() => {
	isDark.value = getTheme() === "dark";
	// 标记栈顶页面，更新弹窗只在当前页面渲染
	markUpdatePage();
	loadStats();
	loadBody();
	loadBindings();
});
</script>

<style lang="scss" scoped>
/* ====== 页面级设计变量：浅色一份、深色一份 ======
   之前是 40+ 处 `.user-dark .xxx` 逐条覆盖，改一处颜色要改两遍；
   现在所有子元素只读变量，深色只在这里换一套值。 */
.user-page {
	--u-card: rgba(255, 255, 255, 0.94);
	--u-card-solid: #ffffff;
	--u-border: rgba(255, 255, 255, 0.72);
	--u-line: rgba(20, 20, 43, 0.07);
	--u-input-bg: rgba(20, 20, 43, 0.035);
	--u-text: #1a1a1a;
	--u-text2: #8a8f99;
	--u-text3: #babdc6;
	--u-shadow: 0 12rpx 40rpx rgba(31, 47, 70, 0.06);
	--u-track: rgba(120, 120, 128, 0.2);
	--u-hero-start: var(--theme-card-start);
	--u-hero-end: var(--theme-card-end);

	min-height: 100vh;
	padding-bottom: calc(48rpx + env(safe-area-inset-bottom));
	background: linear-gradient(
		180deg,
		var(--theme-page-top) 0%,
		var(--theme-page-mid) 220rpx,
		var(--theme-page-bottom) 100%
	);
}

.user-dark {
	--u-card: #232029;
	--u-card-solid: #232029;
	--u-border: rgba(255, 255, 255, 0.07);
	--u-line: rgba(255, 255, 255, 0.08);
	--u-input-bg: rgba(255, 255, 255, 0.05);
	--u-text: #e8e6ef;
	--u-text2: #8e8a9b;
	--u-text3: #5b5766;
	--u-shadow: none;
	--u-track: rgba(255, 255, 255, 0.16);
	--u-hero-start: var(--theme-card-start-dark);
	--u-hero-end: var(--theme-card-end-dark);

	background: linear-gradient(
		180deg,
		var(--theme-page-top-dark) 0%,
		var(--theme-page-mid-dark) 220rpx,
		var(--theme-page-bottom-dark) 100%
	);
}

/* ====== 导航栏 ====== */
/* 页面头部已统一由 components/page-header 承担 */

/* ====== Hero ====== */
.hero {
	margin: 16rpx 32rpx 36rpx;
	padding: 36rpx 36rpx 0;
	border-radius: 40rpx;
	background: linear-gradient(150deg, var(--u-hero-start) 0%, var(--u-hero-end) 100%);
	border: 2rpx solid var(--u-border);
	box-shadow: var(--u-shadow);
}

.hero-top {
	display: flex;
	align-items: center;
}

.avatar {
	width: 116rpx;
	height: 116rpx;
	border-radius: 50%;
	flex: none;
	background: linear-gradient(135deg, var(--theme-primary) 0%, var(--theme-secondary) 100%);
	color: #fff;
	font-size: 46rpx;
	font-weight: 600;
	display: flex;
	align-items: center;
	justify-content: center;
	box-shadow: 0 12rpx 28rpx var(--theme-ring);
}

.hero-main {
	flex: 1;
	min-width: 0;
	margin-left: 26rpx;
}

.hero-name {
	display: block;
	font-size: 38rpx;
	font-weight: 600;
	line-height: 1.25;
	color: var(--u-text);
}

.hero-sub {
	display: flex;
	align-items: center;
	margin-top: 10rpx;
	min-width: 0;
}

.chip {
	flex: none;
	font-size: 22rpx;
	color: var(--theme-primary-strong);
	background: var(--theme-soft-bg);
	padding: 4rpx 16rpx;
	border-radius: 999rpx;
	max-width: 240rpx;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.user-dark .chip {
	color: var(--theme-primary);
	background: var(--theme-soft-bg-dark);
}

.hero-meta {
	font-size: 23rpx;
	color: var(--u-text2);
	margin-left: 12rpx;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.hero-edit {
	width: 60rpx;
	height: 60rpx;
	border-radius: 50%;
	flex: none;
	margin-left: 16rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	background: var(--theme-soft-bg);
}

.user-dark .hero-edit {
	background: var(--theme-soft-bg-dark);
}

.hero-edit:active {
	opacity: 0.6;
}

.hero-stats {
	display: flex;
	margin: 32rpx -36rpx 0;
	padding: 26rpx 0;
	border-top: 2rpx solid var(--u-line);
}

.stat {
	flex: 1;
	display: flex;
	flex-direction: column;
	align-items: center;
}

.stat + .stat {
	border-left: 2rpx solid var(--u-line);
}

.stat-num {
	font-size: 34rpx;
	font-weight: 600;
	line-height: 1.2;
	color: var(--u-text);
}

.stat-label {
	font-size: 22rpx;
	color: var(--u-text2);
	margin-top: 6rpx;
}

/* ====== 通用卡片 ====== */
.card {
	margin: 0 32rpx 36rpx;
	background: var(--u-card);
	border: 2rpx solid var(--u-border);
	border-radius: 32rpx;
	box-shadow: var(--u-shadow);
	overflow: hidden;
}

.group-title {
	display: block;
	margin: 0 44rpx 14rpx;
	font-size: 24rpx;
	color: var(--u-text2);
}

/* ====== 身体数据 ====== */
.body-card {
	padding: 32rpx 32rpx 24rpx;
}

.body-card:active {
	opacity: 0.75;
}

.card-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.card-title {
	font-size: 28rpx;
	font-weight: 600;
	color: var(--u-text);
}

.card-link {
	font-size: 24rpx;
	color: var(--theme-primary-strong);
}

.user-dark .card-link {
	color: var(--theme-primary);
}

.metrics {
	display: flex;
	margin-top: 26rpx;
}

.metric {
	flex: 1;
	display: flex;
	flex-direction: column;
}

.metric-value {
	display: flex;
	align-items: flex-end;
}

.metric-num {
	font-size: 42rpx;
	font-weight: 600;
	line-height: 1.1;
	color: var(--u-text);
}

.metric-unit {
	font-size: 22rpx;
	color: var(--u-text2);
	margin-left: 4rpx;
	margin-bottom: 4rpx;
}

.metric-label {
	font-size: 22rpx;
	color: var(--u-text2);
	margin-top: 8rpx;
}

.spark {
	display: flex;
	align-items: flex-end;
	height: 56rpx;
	margin-top: 22rpx;
}

.spark-bar {
	flex: 1;
	margin-right: 6rpx;
	border-radius: 4rpx 4rpx 2rpx 2rpx;
	background: var(--theme-soft-bg);
}

.user-dark .spark-bar {
	background: var(--theme-soft-bg-dark);
}

.spark-bar:last-child {
	margin-right: 0;
}

.spark-bar--last {
	background: var(--theme-primary);
}

.body-foot {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-top: 20rpx;
	padding-top: 18rpx;
	border-top: 2rpx solid var(--u-line);
}

.body-date {
	font-size: 23rpx;
	color: var(--u-text2);
}

.body-delta {
	font-size: 23rpx;
	color: var(--u-text2);
}

.body-empty {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 20rpx 0 8rpx;
}

.body-empty-text {
	flex: 1;
	min-width: 0;
}

.body-empty-title {
	display: block;
	font-size: 28rpx;
	font-weight: 500;
	color: var(--u-text);
}

.body-empty-desc {
	display: block;
	margin-top: 8rpx;
	font-size: 23rpx;
	color: var(--u-text2);
	line-height: 1.5;
}

.body-empty-action {
	flex: none;
	margin-left: 16rpx;
	font-size: 24rpx;
	color: var(--theme-primary-strong);
}

.user-dark .body-empty-action {
	color: var(--theme-primary);
}

/* ====== 列表行 ====== */
.row {
	display: flex;
	align-items: center;
	min-height: 104rpx;
	padding: 0 32rpx;
}

.row:active {
	background: var(--u-line);
}

.row-icon {
	width: 42rpx;
	height: 42rpx;
	flex: none;
	margin-right: 24rpx;
	display: flex;
	align-items: center;
	justify-content: center;
}

.row-label {
	flex: 1;
	font-size: 30rpx;
	color: var(--u-text);
}

.row-value {
	font-size: 27rpx;
	color: var(--u-text2);
	max-width: 320rpx;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.row-badge {
	min-width: 36rpx;
	height: 36rpx;
	line-height: 36rpx;
	padding: 0 10rpx;
	margin-left: 12rpx;
	border-radius: 999rpx;
	background: #ff3b30;
	color: #fff;
	font-size: 21rpx;
	font-weight: 600;
	text-align: center;
}

.row-arrow {
	margin-left: 12rpx;
	font-size: 34rpx;
	line-height: 1;
	color: var(--u-text3);
}

.row-divider {
	height: 2rpx;
	margin-left: 98rpx;
	background: var(--u-line);
}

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

/* ====== 深色模式开关 ====== */
.switch {
	width: 88rpx;
	height: 52rpx;
	border-radius: 26rpx;
	flex: none;
	position: relative;
	background: var(--u-track);
	transition: background-color 0.2s;
}

.switch--on {
	background: var(--theme-primary);
}

.switch-knob {
	position: absolute;
	top: 4rpx;
	left: 4rpx;
	width: 44rpx;
	height: 44rpx;
	border-radius: 50%;
	background: #fff;
	box-shadow: 0 2rpx 6rpx rgba(0, 0, 0, 0.18);
	transition: transform 0.2s;
}

.switch--on .switch-knob {
	transform: translateX(36rpx);
}

/* ====== 退出 & 版本 ====== */
.logout {
	margin: 8rpx 32rpx 0;
	height: 104rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 30rpx;
	color: #ff3b30;
	background: var(--u-card);
	border: 2rpx solid var(--u-border);
	border-radius: 32rpx;
	box-shadow: var(--u-shadow);
}

.user-dark .logout {
	color: #ff6b6b;
}

.logout:active {
	opacity: 0.65;
}

.version {
	display: block;
	margin-top: 28rpx;
	text-align: center;
	font-size: 22rpx;
	color: var(--u-text3);
}

/* 检查更新：保持小字、不加边框，避免在页面底部堆出视觉重量 */
.check-update {
	display: block;
	margin-top: 10rpx;
	text-align: center;
	font-size: 22rpx;
	color: var(--theme-primary);
}

.check-update--busy {
	color: var(--u-text3);
}

.check-update:active {
	opacity: 0.6;
}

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
