<template>
	<view class="lg" :class="[pageThemeClass, { 'lg-dark': isDark }]"
		:style="{ paddingTop: statusBarHeight + 'px' }">
		<!-- 宽屏左侧品牌区（≥900px 才显示） -->
		<view class="lg-brand">
			<view class="lg-brand-logo">
				<view class="lg-mark">
					<app-icon name="meal" :size="44" color="#fff" />
				</view>
				<text class="lg-brand-name">日历日记</text>
			</view>

			<view class="lg-brand-main">
				<view class="lg-brand-copy">
					<text class="lg-brand-title">把两个人的</text>
					<text class="lg-brand-title">日常，记在同一天里</text>
					<text class="lg-brand-desc">
						每天的小事、身体的变化、这一周吃什么——都留在同一张日历上。
					</text>
				</view>

				<!-- 迷你日历插画：沿用首页「日期 + 人物色点」的语言 -->
				<view class="lg-cal">
					<view class="lg-cal-top">
						<text class="lg-cal-month">12 月</text>
						<text class="lg-cal-sub">本月已记录 26 天</text>
					</view>
					<view class="lg-cal-grid">
						<text v-for="w in WEEKDAYS" :key="'w' + w" class="lg-cal-wk">{{ w }}</text>
						<view v-for="d in MINI_DAYS" :key="'d' + d.day" class="lg-cal-d"
							:class="{ 'lg-cal-d--today': d.today }">
							<text class="lg-cal-num">{{ d.day }}</text>
							<view class="lg-cal-dots">
								<view v-for="(c, i) in d.dots" :key="i" class="lg-dot" :class="'lg-dot--' + c"></view>
							</view>
						</view>
					</view>
				</view>
			</view>

			<text class="lg-brand-foot">记录 · 同步 · 只属于你们两个人</text>
		</view>

		<!-- 表单区 -->
		<view class="lg-panel">
			<!-- 手机端顶部 logo（宽屏由左侧品牌区承担） -->
			<view class="lg-logo">
				<view class="lg-mark lg-mark--sm">
					<app-icon name="meal" :size="40" color="#fff" />
				</view>
				<text class="lg-logo-name">日历日记</text>
			</view>

			<text class="lg-title">{{ isRegister ? "创建账号" : "欢迎回来" }}</text>
			<text class="lg-sub">{{ isRegister ? "两步就能开始记录" : "登录后继续你们的记录" }}</text>

			<!-- 登录 / 注册 分段切换 -->
			<view class="lg-seg">
				<view class="lg-seg-item" :class="{ 'lg-seg-item--on': !isRegister }" @tap="switchMode(false)">
					<text>登录</text>
				</view>
				<view class="lg-seg-item" :class="{ 'lg-seg-item--on': isRegister }" @tap="switchMode(true)">
					<text>注册</text>
				</view>
			</view>

			<!-- 用户名 -->
			<view class="lg-field" :class="{ 'lg-field--error': !!errors.username }">
				<text class="lg-label">用户名</text>
				<view class="lg-control">
					<native-input v-model="username" type="text" name="username" autocomplete="username"
						placeholder="请输入用户名" :maxlength="20" :error="!!errors.username"
						@confirm="handleSubmit" />
				</view>
				<view v-if="errors.username" class="lg-err">
					<text class="lg-err-icon">!</text>
					<text class="lg-err-text">{{ errors.username }}</text>
				</view>
			</view>

			<!-- 密码 -->
			<view class="lg-field" :class="{ 'lg-field--error': !!errors.password }">
				<text class="lg-label">密码</text>
				<view class="lg-control">
					<native-input v-model="password" :type="showPwd ? 'text' : 'password'" name="password"
						:autocomplete="isRegister ? 'new-password' : 'current-password'" placeholder="请输入密码"
						:maxlength="20" :has-suffix="true" :error="!!errors.password" @confirm="handleSubmit" />
					<view class="lg-suffix" role="button" :aria-label="showPwd ? '隐藏密码' : '显示密码'"
						@tap="showPwd = !showPwd">
						<view class="lg-eye" :class="{ 'lg-eye--on': showPwd }">
							<app-icon :name="showPwd ? 'eye-off' : 'eye'" :size="18" unit="px"
								color="currentColor" />
						</view>
					</view>
				</view>
				<view v-if="errors.password" class="lg-err">
					<text class="lg-err-icon">!</text>
					<text class="lg-err-text">{{ errors.password }}</text>
				</view>
				<!-- 密码强度：仅注册态且已输入时出现 -->
				<view v-if="isRegister && password" class="lg-strength" :data-level="pwdLevel">
					<view class="lg-strength-bar">
						<view class="lg-strength-seg"></view>
						<view class="lg-strength-seg"></view>
						<view class="lg-strength-seg"></view>
						<view class="lg-strength-seg"></view>
					</view>
					<text class="lg-strength-text">密码强度：{{ PWD_LEVEL_TEXT[pwdLevel] }}</text>
				</view>
			</view>

			<!-- 确认密码：仅注册 -->
			<view v-if="isRegister" class="lg-field" :class="{ 'lg-field--error': !!errors.password2 }">
				<text class="lg-label">确认密码</text>
				<view class="lg-control">
					<native-input v-model="password2" :type="showPwd2 ? 'text' : 'password'" name="password2"
						autocomplete="new-password" placeholder="再输入一次密码" :maxlength="20" :has-suffix="true"
						:error="!!errors.password2" @confirm="handleSubmit" />
					<view class="lg-suffix" role="button" :aria-label="showPwd2 ? '隐藏密码' : '显示密码'"
						@tap="showPwd2 = !showPwd2">
						<view class="lg-eye" :class="{ 'lg-eye--on': showPwd2 }">
							<app-icon :name="showPwd2 ? 'eye-off' : 'eye'" :size="18" unit="px"
								color="currentColor" />
						</view>
					</view>
				</view>
				<view v-if="errors.password2" class="lg-err">
					<text class="lg-err-icon">!</text>
					<text class="lg-err-text">{{ errors.password2 }}</text>
				</view>
			</view>

			<!-- 记住我：仅登录 -->
			<view v-if="!isRegister" class="lg-row">
				<view class="lg-check" @tap="remember = !remember">
					<view class="lg-check-box" :class="{ 'lg-check-box--on': remember }">
						<app-icon v-if="remember" name="check" :size="22" color="#fff" />
					</view>
					<text class="lg-check-text">记住我</text>
				</view>
			</view>

			<!-- 完善资料（选填，可折叠）：仅注册 -->
			<view v-if="isRegister" class="lg-extra" :class="{ 'lg-extra--open': extraOpen }">
				<view class="lg-extra-toggle" @tap="extraOpen = !extraOpen">
					<view class="lg-extra-title">
						<text class="lg-extra-text">完善资料</text>
						<text class="lg-extra-tag">选填</text>
					</view>
					<text class="lg-extra-arrow">⌄</text>
				</view>
				<view v-if="extraOpen" class="lg-extra-body">
					<view class="lg-field">
						<text class="lg-label">身份标签</text>
						<view class="lg-control">
							<native-input v-model="identityTag" type="text" placeholder="例如：老公 / 老婆 / 晓杰"
								:maxlength="20" />
						</view>
						<text class="lg-hint">显示在日历和统计里，之后随时可以在「我的」里改。</text>
					</view>
					<view class="lg-field lg-field--last">
						<text class="lg-label">性别</text>
						<view class="lg-gender">
							<view class="lg-gender-item" :class="{ 'lg-gender-item--on': gender === '男' }"
								@tap="toggleGender('男')">
								<text>男</text>
							</view>
							<view class="lg-gender-item" :class="{ 'lg-gender-item--on': gender === '女' }"
								@tap="toggleGender('女')">
								<text>女</text>
							</view>
						</view>
						<text class="lg-hint">用于界面配色，也可以不选。</text>
					</view>
				</view>
			</view>

			<!-- 提交 -->
			<view class="lg-submit" :class="{ 'lg-submit--loading': submitting }" @tap="handleSubmit">
				<view v-if="submitting" class="lg-spinner"></view>
				<text class="lg-submit-text">{{ submitting ? "处理中…" : isRegister ? "注册并登录" : "登录" }}</text>
			</view>

			<view class="lg-terms">
				<text>继续即表示同意</text>
				<text class="lg-terms-link" @tap="showTerms">服务条款</text>
				<text>与</text>
				<text class="lg-terms-link" @tap="showPrivacy">隐私政策</text>
			</view>
		</view>
	</view>
</template>

<script setup>
import { ref, reactive, computed } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import { login, register } from "@/api/auth.js";
import { setAuth, checkAuth } from "@/store/auth.js";
import { getTheme } from "@/store/theme.js";
import { getCurrentProfileThemeClass } from "@/store/profile-theme.js";
import AppIcon from "@/components/app-icon/index.vue";
import NativeInput from "@/components/native-input/index.vue";

/**
 * 登录页（Web 版：H5 + App WebView）
 *
 * 输入框统一走 components/native-input，内部按平台分叉：
 *   - H5：原生 <input>，密码显隐、密码管理器填充、回车提交都依赖真实 DOM
 *   - App：uni 的 <input> 组件（app-vue 逻辑层没有 DOM，原生标签的事件取不到值）
 *
 * 单位用 px 而不是 rpx：本页要在 ≥900px 的宽屏上切双栏，rpx 会随视口线性放大。
 */

const isDark = ref(getTheme() === "dark");
const pageThemeClass = ref(getCurrentProfileThemeClass());

/** 状态栏高度：H5 为 0，App 端用来自定义导航的顶部留白 */
const statusBarHeight = (() => {
	try {
		return uni.getSystemInfoSync().statusBarHeight || 0;
	} catch (_) {
		return 0;
	}
})();

const isRegister = ref(false);
const username = ref("");
const password = ref("");
const password2 = ref("");
const identityTag = ref("");
const gender = ref("");
const remember = ref(true);
const extraOpen = ref(false);
const showPwd = ref(false);
const showPwd2 = ref(false);
const submitting = ref(false);

/** 字段级错误：校验与后端返回都写这里，取代原来的 toast */
const errors = reactive({ username: "", password: "", password2: "" });

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
/** 品牌区插画数据：today 为当天，dots 模拟首页的人物色点 */
const MINI_DAYS = [
	{ day: 1 }, { day: 2 }, { day: 3 }, { day: 4 }, { day: 5 }, { day: 6 }, { day: 7 },
	{ day: 8 }, { day: 9 }, { day: 10 },
	{ day: 11, dots: ["a", "b"] },
	{ day: 12, dots: ["c"] },
	{ day: 13 },
	{ day: 14, dots: ["a", "c"], today: true },
	{ day: 15 }, { day: 16 }, { day: 17 }, { day: 18 }, { day: 19 }, { day: 20 }, { day: 21 },
];

const PWD_LEVEL_TEXT = ["", "弱", "中", "良好", "强"];
const pwdLevel = computed(() => {
	const v = password.value;
	if (!v) return 0;
	let s = 0;
	if (v.length >= 6) s++;
	if (v.length >= 10) s++;
	if (/[A-Za-z]/.test(v) && /\d/.test(v)) s++;
	if (/[^A-Za-z0-9]/.test(v)) s++;
	return Math.max(1, s);
});

// 页面进入时先检查登录态
onLoad(() => {
	if (checkAuth()) {
		uni.reLaunch({ url: "/pages/index/index" });
	}
});

// 登录页通常在未登录时打开，此时会回落到中性主题；
// 如果本地还保留了用户资料，重新展示时也会同步到对应的主题色。
onShow(() => {
	isDark.value = getTheme() === "dark";
	pageThemeClass.value = getCurrentProfileThemeClass();
});

function clearErrors() {
	errors.username = "";
	errors.password = "";
	errors.password2 = "";
}

function switchMode(register) {
	if (isRegister.value === register) return;
	isRegister.value = register;
	clearErrors();
	password2.value = "";
	if (!register) extraOpen.value = false;
}

function toggleGender(val) {
	gender.value = gender.value === val ? "" : val;
}

/** 前端校验：返回是否通过，错误直接写到对应字段 */
function validate() {
	clearErrors();
	const name = username.value.trim();
	if (!name) {
		errors.username = "请输入用户名";
	} else if (name.length < 2) {
		errors.username = "用户名至少 2 个字符";
	}
	if (!password.value) {
		errors.password = "请输入密码";
	} else if (isRegister.value && password.value.length < 6) {
		errors.password = "密码至少 6 位";
	}
	if (isRegister.value) {
		if (!password2.value) {
			errors.password2 = "请再输入一次密码";
		} else if (password2.value !== password.value) {
			errors.password2 = "两次输入的密码不一致";
		}
	}
	return !errors.username && !errors.password && !errors.password2;
}

/**
 * 把后端错误落到具体字段上。
 * 后端实测：账号密码错误 → HTTP 401 + "record not found"；
 * 用户名占用 → "username already exists"；缺参数 → "username and password are required"。
 */
function applyServerError(e) {
	const msg = (e && e.message) || "";
	if (/already exists/i.test(msg)) {
		errors.username = "该用户名已被占用";
	} else if (/required/i.test(msg)) {
		errors.username = "请输入用户名";
		errors.password = "请输入密码";
	} else if (/record not found|not found|incorrect|invalid/i.test(msg)) {
		errors.username = "用户名或密码不正确";
	} else {
		errors.username = msg || "登录失败，请稍后重试";
	}
}

async function handleSubmit() {
	if (submitting.value) return;
	if (!validate()) return;

	submitting.value = true;
	/** 注册成功但自动登录失败时，提示要指向「去登录」，不能报成账号密码错误 */
	let registered = false;
	try {
		const name = username.value.trim();
		let data;
		if (isRegister.value) {
			data = await register(name, password.value, identityTag.value.trim(), gender.value);
			if (!data || !data.id) throw new Error("注册失败");
			registered = true;
			// 注册成功后自动登录，保持用户只操作一次的体验。
			data = await login(name, password.value);
		} else {
			data = await login(name, password.value);
		}

		if (data && data.token) {
			// 注册态不显示「记住我」，此时按持久登录处理：
			// 若沿用登录态里被取消勾选的值，用户会在看不见开关的情况下被存成会话登录。
			setAuth(data.token, data, isRegister.value ? true : remember.value);
			uni.showToast({ title: "登录成功", icon: "success" });
			// 成功后保持 loading 直到跳转完成：reLaunch 有 500ms 延迟，
			// 若这里立刻复位 submitting，用户在这段时间内再点会发出第二次登录请求。
			setTimeout(() => {
				uni.reLaunch({ url: "/pages/index/index" });
				submitting.value = false;
			}, 500);
			return;
		}
		// 没有拿到 token（理论上不该发生）时按失败处理，恢复按钮
		errors.username = "登录失败，请稍后重试";
	} catch (e) {
		if (registered) {
			// 账号已创建，只是自动登录没成功：切回登录态并说明情况
			switchMode(false);
			errors.username = "账号已创建，请用刚才的密码登录";
		} else {
			applyServerError(e);
		}
	}
	submitting.value = false;
}

// 条款与隐私政策暂无对应页面，先给出明确说明而不是死链
function showTerms() {
	uni.showModal({
		title: "服务条款",
		content: "条款内容尚未提供。",
		showCancel: false,
	});
}

function showPrivacy() {
	uni.showModal({
		title: "隐私政策",
		content: "隐私政策内容尚未提供。",
		showCancel: false,
	});
}
</script>

<style lang="scss" scoped>
/* ---- 主题变量：浅色为默认，深色由 .lg-dark 覆盖 ---- */
.lg {
	--lg-primary: var(--theme-primary);
	--lg-primary-strong: var(--theme-primary-strong);
	--lg-secondary: var(--theme-secondary);
	--lg-ring: rgba(147, 137, 222, 0.18);
	--lg-soft: rgba(147, 137, 222, 0.08);
	--lg-bg: #ffffff;
	--lg-page-top: var(--theme-page-top);
	--lg-page-mid: var(--theme-page-mid);
	--lg-page-bottom: var(--theme-page-bottom);
	--lg-text: #1a1a1a;
	--lg-text-2: #5c5c66;
	--lg-text-3: #9a9aa5;
	--lg-field-bg: #f7f6fa;
	--lg-field-border: #e9e7f0;
	--lg-focus: #9389de;
	--lg-divider: #eceaf2;
	--lg-danger: #dd524d;
	--lg-danger-ring: rgba(221, 82, 77, 0.16);
	--lg-shadow-btn: 0 12px 28px rgba(147, 137, 222, 0.28);
	--lg-shadow-cal: 0 24px 60px rgba(60, 50, 110, 0.1);

	min-height: 100vh;
	display: flex;
	box-sizing: border-box;
	background: linear-gradient(180deg,
			var(--lg-page-top) 0%,
			var(--lg-page-mid) 38%,
			var(--lg-page-bottom) 100%);
	color: var(--lg-text);
}

.lg-dark {
	--lg-ring: rgba(147, 137, 222, 0.28);
	--lg-soft: rgba(147, 137, 222, 0.14);
	--lg-bg: #17151c;
	--lg-page-top: var(--theme-page-top-dark);
	--lg-page-mid: var(--theme-page-mid-dark);
	--lg-page-bottom: var(--theme-page-bottom-dark);
	--lg-text: #ececf0;
	--lg-text-2: #a9a9b6;
	--lg-text-3: #7b7b88;
	--lg-field-bg: #252230;
	--lg-field-border: #35313f;
	--lg-focus: #a69cf0;
	--lg-divider: #302c39;
	--lg-shadow-btn: 0 12px 28px rgba(110, 100, 190, 0.35);
	--lg-shadow-cal: 0 24px 60px rgba(0, 0, 0, 0.45);
}

/* ---- 品牌区（宽屏） ---- */
.lg-brand {
	display: none;
	flex: 1 1 46%;
	flex-direction: column;
	justify-content: space-between;
	padding: 72px 56px;
	background:
		radial-gradient(120% 90% at 10% 0%, rgba(147, 137, 222, 0.22) 0%, rgba(147, 137, 222, 0) 60%),
		radial-gradient(90% 80% at 100% 100%, rgba(149, 175, 228, 0.22) 0%, rgba(149, 175, 228, 0) 60%);
}

.lg-brand-logo {
	display: flex;
	align-items: center;
	gap: 12px;
}

.lg-mark {
	width: 40px;
	height: 40px;
	border-radius: 12px;
	background: linear-gradient(135deg, var(--lg-primary), var(--lg-secondary));
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}

.lg-mark--sm {
	width: 36px;
	height: 36px;
	border-radius: 11px;
}

.lg-brand-name {
	font-size: 17px;
	font-weight: 600;
	letter-spacing: 0.2px;
}

.lg-brand-title {
	display: block;
	font-size: 34px;
	line-height: 1.35;
	font-weight: 700;
	letter-spacing: 0.5px;
}

.lg-brand-desc {
	display: block;
	margin-top: 18px;
	font-size: 15px;
	line-height: 1.8;
	color: var(--lg-text-2);
	max-width: 340px;
}

.lg-brand-foot {
	font-size: 12px;
	color: var(--lg-text-3);
}

/* 迷你日历插画 */
.lg-cal {
	margin-top: 44px;
	width: 300px;
	padding: 20px 22px 22px;
	background: var(--lg-bg);
	border: 1px solid var(--lg-divider);
	border-radius: 20px;
	box-shadow: var(--lg-shadow-cal);
}

.lg-cal-top {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	margin-bottom: 16px;
}

.lg-cal-month {
	font-size: 15px;
	font-weight: 600;
}

.lg-cal-sub {
	font-size: 12px;
	color: var(--lg-text-3);
}

.lg-cal-grid {
	display: flex;
	flex-wrap: wrap;
}

.lg-cal-wk,
.lg-cal-d {
	width: 14.2857%;
	text-align: center;
}

.lg-cal-wk {
	font-size: 11px;
	color: var(--lg-text-3);
	padding-bottom: 4px;
}

.lg-cal-d {
	height: 30px;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 3px;
	border-radius: 9px;
}

.lg-cal-num {
	font-size: 12px;
	color: var(--lg-text-2);
}

.lg-cal-d--today {
	background: var(--lg-soft);
}

.lg-cal-d--today .lg-cal-num {
	color: var(--lg-primary-strong);
	font-weight: 600;
}

.lg-cal-dots {
	display: flex;
	gap: 3px;
	height: 4px;
}

.lg-dot {
	width: 4px;
	height: 4px;
	border-radius: 50%;
}

.lg-dot--a {
	background: #9389de;
}

.lg-dot--b {
	background: #f0ad4e;
}

.lg-dot--c {
	background: #4cd964;
}

/* ---- 表单区 ---- */
.lg-panel {
	flex: 1 1 54%;
	width: 100%;
	max-width: 460px;
	margin: 0 auto;
	padding: 72px 28px 48px;
	display: flex;
	flex-direction: column;
	justify-content: center;
}

.lg-logo {
	display: flex;
	align-items: center;
	gap: 10px;
	margin-bottom: 40px;
}

.lg-logo-name {
	font-size: 15px;
	font-weight: 600;
}

.lg-title {
	font-size: 26px;
	font-weight: 700;
	letter-spacing: 0.3px;
}

.lg-sub {
	margin-top: 8px;
	margin-bottom: 32px;
	font-size: 14px;
	color: var(--lg-text-2);
}

/* 分段切换 */
.lg-seg {
	display: flex;
	padding: 4px;
	margin-bottom: 28px;
	background: var(--lg-field-bg);
	border-radius: 14px;
}

.lg-seg-item {
	flex: 1;
	padding: 10px 0;
	text-align: center;
	font-size: 14px;
	font-weight: 500;
	color: var(--lg-text-2);
	border-radius: 10px;
	transition: all 0.18s;
}

.lg-seg-item--on {
	background: var(--lg-bg);
	color: var(--lg-primary-strong);
	font-weight: 600;
	box-shadow: 0 2px 8px rgba(60, 50, 110, 0.08);
}

/* 字段 */
.lg-field {
	margin-bottom: 18px;
}

.lg-field--last {
	margin-bottom: 0;
}

.lg-label {
	display: block;
	margin-bottom: 8px;
	font-size: 13px;
	font-weight: 500;
	color: var(--lg-text-2);
}

.lg-control {
	position: relative;
	display: flex;
	align-items: center;
}

/* 密码显隐：眼睛图标走 app-icon（字形来自 CDN，见 utils/icon-font.js） */
.lg-suffix {
	position: absolute;
	right: 8px;
	height: 34px;
	padding: 0 10px;
	display: flex;
	align-items: center;
	border-radius: 9px;
	cursor: pointer;
}

/* 只负责颜色：app-icon 用 color="currentColor" 继承这里，
 * 这样明暗/主题切换仍然由 CSS 变量决定，不用在 JS 里取值 */
.lg-eye {
	display: flex;
	align-items: center;
	color: var(--lg-text-3);
	transition: color 0.15s;
}

/* 明文状态（眼睛划掉）用主题色，和「已打开」的视觉对应 */
.lg-eye--on {
	color: var(--lg-primary-strong);
}

.lg-err {
	display: flex;
	align-items: center;
	gap: 6px;
	margin-top: 7px;
}

.lg-err-icon {
	width: 14px;
	height: 14px;
	border-radius: 50%;
	background: var(--lg-danger);
	color: #fff;
	font-size: 10px;
	font-weight: 700;
	line-height: 14px;
	text-align: center;
	flex-shrink: 0;
}

.lg-err-text {
	font-size: 12.5px;
	color: var(--lg-danger);
}

/* 密码强度 */
.lg-strength {
	margin-top: 10px;
}

.lg-strength-bar {
	display: flex;
	gap: 6px;
}

.lg-strength-seg {
	flex: 1;
	height: 4px;
	border-radius: 4px;
	background: var(--lg-field-border);
	transition: background 0.2s;
}

.lg-strength[data-level="1"] .lg-strength-seg:nth-child(-n + 1),
.lg-strength[data-level="2"] .lg-strength-seg:nth-child(-n + 2) {
	background: #f0ad4e;
}

.lg-strength[data-level="3"] .lg-strength-seg:nth-child(-n + 3),
.lg-strength[data-level="4"] .lg-strength-seg {
	background: #4cd964;
}

.lg-strength-text {
	display: block;
	margin-top: 6px;
	font-size: 12px;
	color: var(--lg-text-3);
}

/* 记住我 */
.lg-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin: 4px 0 26px;
}

.lg-check {
	display: flex;
	align-items: center;
	gap: 8px;
}

.lg-check-box {
	width: 18px;
	height: 18px;
	border-radius: 6px;
	border: 1.5px solid var(--lg-field-border);
	background: var(--lg-field-bg);
	display: flex;
	align-items: center;
	justify-content: center;
	transition: all 0.15s;
}

.lg-check-box--on {
	background: var(--lg-primary);
	border-color: var(--lg-primary);
}

.lg-check-text {
	font-size: 13px;
	color: var(--lg-text-2);
}

/* 完善资料折叠区 */
.lg-extra {
	margin: 2px 0 26px;
}

.lg-extra-toggle {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 12px 14px;
	border: 1.5px dashed var(--lg-field-border);
	border-radius: 14px;
}

.lg-extra--open .lg-extra-toggle {
	border-style: solid;
	border-color: var(--lg-ring);
	background: var(--lg-soft);
}

.lg-extra-title {
	display: flex;
	align-items: center;
}

.lg-extra-text {
	font-size: 13.5px;
	color: var(--lg-text-2);
}

.lg-extra-tag {
	margin-left: 6px;
	font-size: 12px;
	color: var(--lg-text-3);
}

.lg-extra-arrow {
	font-size: 16px;
	line-height: 1;
	color: var(--lg-text-3);
	transition: transform 0.2s;
}

.lg-extra--open .lg-extra-arrow {
	transform: rotate(180deg);
}

.lg-extra-body {
	padding: 18px 2px 0;
}

.lg-hint {
	display: block;
	margin-top: 8px;
	font-size: 12px;
	line-height: 1.6;
	color: var(--lg-text-3);
}

.lg-gender {
	display: flex;
	gap: 10px;
}

.lg-gender-item {
	flex: 1;
	height: 46px;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 14px;
	color: var(--lg-text-2);
	border-radius: 13px;
	border: 1.5px solid var(--lg-field-border);
	background: var(--lg-field-bg);
	transition: all 0.15s;
}

.lg-gender-item--on {
	border-color: var(--lg-primary);
	background: var(--lg-soft);
	color: var(--lg-primary-strong);
	font-weight: 600;
}

/* 提交按钮 */
.lg-submit {
	height: 52px;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	border-radius: 16px;
	background: linear-gradient(135deg, var(--lg-primary), var(--lg-secondary));
	box-shadow: var(--lg-shadow-btn);
	transition: transform 0.12s, opacity 0.15s;
}

.lg-submit:active {
	transform: translateY(1px) scale(0.99);
	opacity: 0.9;
}

.lg-submit--loading {
	opacity: 0.72;
}

.lg-submit-text {
	font-size: 16px;
	font-weight: 600;
	letter-spacing: 1px;
	color: #fff;
}

.lg-spinner {
	width: 17px;
	height: 17px;
	border: 2.5px solid rgba(255, 255, 255, 0.35);
	border-top-color: #fff;
	border-radius: 50%;
	animation: lg-spin 0.7s linear infinite;
}

@keyframes lg-spin {
	to {
		transform: rotate(360deg);
	}
}

/* 条款 */
.lg-terms {
	margin-top: 26px;
	text-align: center;
	font-size: 12px;
	line-height: 1.7;
	color: var(--lg-text-3);
}

.lg-terms-link {
	color: var(--lg-text-2);
	border-bottom: 1px solid var(--lg-divider);
}

/* ---- 宽屏：左右双栏 ---- */
@media (min-width: 900px) {
	.lg-brand {
		display: flex;
	}

	.lg-logo {
		display: none;
	}

	.lg-panel {
		max-width: 460px;
		padding: 56px 40px;
	}

	.lg-title {
		font-size: 28px;
	}
}
</style>
