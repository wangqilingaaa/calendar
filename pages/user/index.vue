<template>
	<view class="user-page" :class="[pageThemeClass, { 'user-dark': isDark }]">
		<!-- ====== 自定义导航栏 ====== -->
		<page-header title="我的" @back="goBack" />

		<!-- ====== 身份 Hero：头像 + 名字 + 标签 + 本月概览 ====== -->
		<user-hero :user-name="userName" :user-initial="userInitial" :identity-tag="identityTag"
			:binding-text="bindingText" :stats="stats" :theme-color="themeColor" @edit="openEditProfile" />

		<!-- ====== 身体数据 ====== -->
		<user-body-card :records="bodyRecords" @open="goBodyPage" />

		<!-- ====== 账号与关系 ====== -->
		<user-account-card :profile-text="profileText" :binding-row-text="bindingRowText"
			:pending-incoming-count="pendingIncomingCount" :color-persons="colorPersons" :theme-color="themeColor"
			@edit-profile="openEditProfile" @open-binding="goBindingPage" @open-color="goPersonColorPage" />

		<!-- ====== 偏好 ====== -->
		<user-prefs-card :is-dark="isDark" :theme-color="themeColor" @toggle-theme="toggleTheme"
			@open-meal="goMealPage" />

		<!-- ====== 退出登录 / 版本 / 检查更新 ====== -->
		<user-footer :version="appVersion" @logout="handleLogout" />

		<app-update-host />

		<!-- ====== 编辑资料：底部抽屉 ====== -->
		<user-profile-sheet :visible="showEditProfile" :identity-tag="identityTag" :gender="gender"
			@close="closeEditProfile" @save="handleSaveProfile" />
	</view>
</template>

<script setup>
import { ref, computed } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { getUser, logout, updateUserFields } from "@/store/auth.js";
import { setTheme } from "@/store/theme.js";
import { refreshProfileTheme } from "@/store/profile-theme.js";
import { usePageTheme } from "@/composables/use-page-theme.js";
import { useUserDashboard } from "@/composables/use-user-dashboard.js";
import { updateProfile } from "@/api/auth.js";
import { syncUpdateHostOnShow } from "@/store/app-update.js";
import { CURRENT_VERSION_NAME } from "@/utils/app-version.js";
import PageHeader from "@/components/common/page-header/index.vue";
import AppUpdateHost from "@/components/app-update/host/index.vue";
import UserHero from "@/components/user/hero.vue";
import UserBodyCard from "@/components/user/body-card.vue";
import UserAccountCard from "@/components/user/account-card.vue";
import UserPrefsCard from "@/components/user/prefs-card.vue";
import UserFooter from "@/components/user/footer.vue";
import UserProfileSheet from "@/components/user/profile-sheet.vue";

/** 版本号统一取自 version.json，发版脚本会同步 manifest 与 version.json，不再手工维护 */
const appVersion = CURRENT_VERSION_NAME;

/** 资料主题 → 图标主色：app-icon 需要具体色值，读不到 CSS 变量 */
const THEME_COLORS = {
	"theme-male": "#6B93D4",
	"theme-female": "#CA8CAB",
	"theme-neutral": "#8479D2",
};

const { isDark, pageThemeClass } = usePageTheme();
const user = getUser() || {};
const userId = user.id || 0;
const userName = user.username || "未登录";
const userInitial = computed(() => (userName[0] || "U").toUpperCase());

/* ---- 身份标签 & 性别（保存后立即切换资料主题） ---- */
const identityTag = ref(user.identity_tag || "");
const gender = ref(user.gender || "");

const themeColor = computed(
	() => THEME_COLORS[pageThemeClass.value] || THEME_COLORS["theme-neutral"],
);

const profileText = computed(() => {
	const parts = [identityTag.value, gender.value].filter(Boolean);
	return parts.length ? parts.join(" · ") : "未设置";
});

/* ============ 数据加载：Hero 统计 / 身体摘要 / 绑定与人物配色 ============ */
const {
	stats,
	bodyRecords,
	colorPersons,
	bindingText,
	bindingRowText,
	pendingIncomingCount,
	loadStats,
	loadBody,
	loadBindings,
	refreshColorPersons,
} = useUserDashboard();

/* ============ 编辑资料抽屉 ============ */
const showEditProfile = ref(false);

function openEditProfile() {
	showEditProfile.value = true;
}

function closeEditProfile() {
	showEditProfile.value = false;
}

async function handleSaveProfile({ identityTag: nextTag, gender: nextGender }) {
	try {
		await updateProfile(userId, {
			identity_tag: nextTag,
			gender: nextGender,
		});
		identityTag.value = nextTag;
		gender.value = nextGender;
		updateUserFields({
			identity_tag: identityTag.value,
			gender: gender.value,
		});
		refreshProfileTheme(gender.value);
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
	setTheme(isDark.value ? "light" : "dark");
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
	// 标记栈顶页面（更新弹窗只在栈顶页面渲染）并触发更新检查
	syncUpdateHostOnShow();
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

/* 其余区块样式已拆入 components/user/*，页面只保留页面级变量与布局容器 */
</style>
