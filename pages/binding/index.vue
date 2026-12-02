<template>
	<view class="binding-page" :class="[pageThemeClass, { 'binding-dark': isDark }]">
		<!-- 头部 -->
		<view class="binding-head" :style="headStyle">
			<text class="head-back" @tap="goBack">‹</text>
			<text class="head-title">伴侣绑定</text>
			<text class="head-spacer"></text>
		</view>

		<!-- 已绑定 -->
		<view class="section-title">已绑定</view>
		<view v-if="activeBindings.length" class="card-list">
			<view v-for="b in activeBindings" :key="b.id" class="card bind-card">
				<view class="bind-info">
					<view class="bind-name-row">
						<text class="bind-name">{{ partnerName(b) }}</text>
						<text v-if="partnerTag(b)" class="bind-gender-tag">{{ partnerTag(b) }}</text>
					</view>
					<text class="bind-date">绑定于 {{ formatDate(b.bound_at) }}</text>
				</view>
				<text class="unbind-btn" @tap="handleUnbind(b)">解绑</text>
			</view>
		</view>
		<!-- 空状态单独展示，避免无数据时页面显得像未渲染完成 -->
		<view v-else class="card bind-empty-card">
			<text class="bind-empty-title">还没有绑定关系</text>
			<text class="bind-empty-desc">在下方输入对方用户 ID，发送申请后等待对方确认即可</text>
		</view>

		<!-- 待审批的申请（收到的） -->
		<view v-if="incomingRequests.length" class="section-title">
			收到的申请<text class="section-count">{{ incomingRequests.length }}</text>
		</view>
		<view v-if="incomingRequests.length" class="card-list">
			<view v-for="b in incomingRequests" :key="b.id" class="card bind-card">
				<view class="bind-info">
					<view class="bind-name-row">
						<text class="bind-name">{{ partnerName(b) }}</text>
						<text v-if="partnerTag(b)" class="bind-gender-tag">{{ partnerTag(b) }}</text>
					</view>
					<text class="bind-date">请求与你绑定</text>
				</view>
				<view class="bind-actions">
					<text class="accept-btn" @tap="handleAccept(b)">同意</text>
				</view>
			</view>
		</view>

		<!-- 已发出的申请 -->
		<view v-if="outgoingRequests.length" class="section-title">发出的申请</view>
		<view v-if="outgoingRequests.length" class="card-list">
			<view v-for="b in outgoingRequests" :key="b.id" class="card bind-card">
				<view class="bind-info">
					<view class="bind-name-row">
						<text class="bind-name">{{ partnerName(b) }}</text>
						<text v-if="partnerTag(b)" class="bind-gender-tag">{{ partnerTag(b) }}</text>
					</view>
					<text class="bind-date">等待对方同意</text>
				</view>
			</view>
		</view>

		<!-- 发起绑定 -->
		<view class="section-title">发起绑定</view>
		<view class="card apply-card">
			<view class="apply-row">
				<input class="apply-input" v-model="targetUserId" type="number" placeholder="输入对方用户 ID" />
				<text class="apply-btn" @tap="handleApply">发送申请</text>
			</view>
			<text class="apply-hint">
				发送后需要等待对方同意，关系建立后会显示在上方列表；绑定后彼此的日记与健身记录双向同步
			</text>
		</view>
	</view>
</template>

<script setup>
import { ref, computed } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { getUser } from "@/store/auth.js";
import { getTheme } from "@/store/theme.js";
import { getCurrentProfileThemeClass } from "@/store/profile-theme.js";
import { usePageHeadStyle } from "@/utils/page-head.js";
import {
	getBindings,
	applyBinding,
	acceptBinding,
	unbindBinding,
} from "@/api/binding.js";

const isDark = ref(getTheme() === "dark");
const pageThemeClass = ref(getCurrentProfileThemeClass());
const headStyle = usePageHeadStyle();

const userId = (getUser() || {}).id || 0;

const bindings = ref([]);
const targetUserId = ref("");

/* ---- 分类列表 ---- */
const activeBindings = computed(() =>
	bindings.value.filter((b) => b.status === "active"),
);
const incomingRequests = computed(() =>
	bindings.value.filter(
		(b) => b.status === "pending" && b.role === "receiver",
	),
);
const outgoingRequests = computed(() =>
	bindings.value.filter(
		(b) => b.status === "pending" && b.role === "requester",
	),
);

/* ---- 对方信息 ---- */
function partnerName(b) {
	if (b.partner_user) {
		return b.partner_user.username || "用户" + b.partner_user_id;
	}
	return "用户" + (b.partner_user_id || "?");
}

function partnerTag(b) {
	if (!b.partner_user) return "";
	const { identity_tag: tag, gender } = b.partner_user;
	return [tag, gender].filter(Boolean).join(" ");
}

function formatDate(d) {
	if (!d) return "";
	return d.substring(0, 10);
}

/* ---- 数据加载 ---- */
async function loadBindings() {
	try {
		const result = await getBindings();
		bindings.value = Array.isArray(result?.list) ? result.list : [];
	} catch (_) {
		bindings.value = [];
	}
}

// onShow 覆盖首次进入与从其他页面返回的场景（例如修改身份标签后回到本页）
onShow(() => {
	isDark.value = getTheme() === "dark";
	pageThemeClass.value = getCurrentProfileThemeClass();
	loadBindings();
});

/* ---- 操作 ---- */
async function handleApply() {
	const id = parseInt(targetUserId.value);
	if (!id || id === userId) {
		uni.showToast({ title: "请输入有效的用户 ID", icon: "none" });
		return;
	}
	try {
		await applyBinding(id);
		targetUserId.value = "";
		uni.showToast({ title: "申请已发送", icon: "success" });
		loadBindings();
	} catch (_) { }
}

async function handleAccept(b) {
	try {
		await acceptBinding(b.id);
		uni.showToast({ title: "已同意", icon: "success" });
		loadBindings();
	} catch (_) { }
}

function handleUnbind(b) {
	uni.showModal({
		title: "解绑",
		content: `确定解除与${partnerName(b)}的绑定吗？解绑后历史记录保留，但新增内容不再同步。`,
		success: async (res) => {
			if (!res.confirm) return;
			try {
				await unbindBinding(b.id);
				uni.showToast({ title: "已解绑", icon: "success" });
				loadBindings();
			} catch (_) { }
		},
	});
}

function goBack() {
	uni.navigateBack();
}
</script>

<style lang="scss" scoped>
.binding-page {
	min-height: 100vh;
	padding-bottom: 80rpx;
	background: linear-gradient(180deg,
			var(--theme-page-top) 0%,
			var(--theme-page-mid) 220rpx,
			var(--theme-page-bottom) 100%);
}

.binding-dark {
	background: linear-gradient(180deg,
			var(--theme-page-top-dark) 0%,
			var(--theme-page-mid-dark) 220rpx,
			var(--theme-page-bottom-dark) 100%);
}

/* ---- 头部 ---- */
.binding-head {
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

.binding-dark .head-back {
	color: #e5e5e7;
}

.head-title {
	font-size: 34rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.binding-dark .head-title {
	color: #e5e5e7;
}

.head-spacer {
	width: 60rpx;
}

/* ---- 分区标题 ---- */
.section-title {
	font-size: 28rpx;
	font-weight: 600;
	color: var(--theme-primary-strong);
	padding: 18rpx 30rpx 12rpx;
	letter-spacing: 1rpx;
}

.binding-dark .section-title {
	color: var(--theme-primary);
}

.section-count {
	margin-left: 10rpx;
	font-size: 22rpx;
	color: #fff;
	background: #ff3b30;
	padding: 2rpx 14rpx;
	border-radius: 999rpx;
}

/* ---- 卡片底座 ---- */
.card {
	margin: 0 24rpx 20rpx;
	padding: 28rpx;
	background: rgba(255, 255, 255, 0.92);
	border: 1px solid rgba(255, 255, 255, 0.72);
	border-radius: 28rpx;
	box-shadow: 0 16rpx 36rpx rgba(31, 47, 70, 0.08);
	display: flex;
	align-items: center;
}

.binding-dark .card {
	background: rgba(37, 39, 46, 0.96);
	border-color: rgba(255, 255, 255, 0.06);
	box-shadow: 0 16rpx 36rpx rgba(0, 0, 0, 0.26);
}

/* ---- 绑定列表 ---- */
.card-list {
	display: flex;
	flex-direction: column;
	gap: 12rpx;
}

.bind-card {
	justify-content: space-between;
	margin: 0 24rpx;
	padding: 26rpx 28rpx;
	min-height: 120rpx;
}

.bind-info {
	flex: 1;
	min-width: 0;
}

.bind-name-row {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 12rpx;
}

.bind-name {
	font-size: 30rpx;
	font-weight: 600;
	color: #1a1a1a;
}

.binding-dark .bind-name {
	color: #e5e5e7;
}

.bind-gender-tag {
	font-size: 20rpx;
	color: var(--theme-primary-strong);
	background: var(--theme-soft-bg);
	padding: 6rpx 14rpx;
	border-radius: 18rpx;
}

.binding-dark .bind-gender-tag {
	color: var(--theme-primary);
	background: var(--theme-soft-bg-dark);
}

.bind-date {
	font-size: 22rpx;
	color: #8a8f99;
	margin-top: 10rpx;
	display: block;
	line-height: 1.4;
}

.binding-dark .bind-date {
	color: #8e8e93;
}

.bind-actions {
	display: flex;
	align-items: center;
	flex-shrink: 0;
	margin-left: 20rpx;
}

.unbind-btn {
	font-size: 24rpx;
	color: #ff3b30;
	padding: 14rpx 26rpx;
	background: rgba(255, 59, 48, 0.1);
	border-radius: 999rpx;
	font-weight: 600;
	flex-shrink: 0;
}

.unbind-btn:active {
	opacity: 0.6;
}

.accept-btn {
	font-size: 24rpx;
	color: #fff;
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	padding: 14rpx 28rpx;
	border-radius: 999rpx;
	font-weight: 600;
	box-shadow: 0 10rpx 20rpx var(--theme-ring);
}

.accept-btn:active {
	opacity: 0.75;
}

/* ---- 空状态 ---- */
.bind-empty-card {
	flex-direction: column;
	align-items: flex-start;
	padding: 30rpx 28rpx;
}

.bind-empty-title {
	font-size: 28rpx;
	font-weight: 600;
	color: #1a1a1a;
}

.binding-dark .bind-empty-title {
	color: #e5e5e7;
}

.bind-empty-desc {
	margin-top: 10rpx;
	font-size: 24rpx;
	line-height: 1.6;
	color: #8a8f99;
}

.binding-dark .bind-empty-desc {
	color: #8e8e93;
}

/* ---- 发起绑定 ---- */
.apply-card {
	/* 输入区既要像表单，也要保持和页面卡片体系一致 */
	flex-direction: column;
	align-items: stretch;
}

.apply-row {
	display: flex;
	align-items: center;
	width: 100%;
	gap: 16rpx;
}

.apply-input {
	flex: 1;
	height: 84rpx;
	border: 2rpx solid var(--theme-ring);
	border-radius: 40rpx;
	padding: 0 28rpx;
	font-size: 26rpx;
	background: rgba(255, 255, 255, 0.96);
	color: #1a1a1a;
	box-sizing: border-box;
}

.binding-dark .apply-input {
	background: #3a3a3c;
	border-color: var(--theme-soft-bg-dark);
	color: #e5e5e7;
}

.apply-btn {
	flex-shrink: 0;
	padding: 0 34rpx;
	height: 84rpx;
	line-height: 84rpx;
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
	border-radius: 40rpx;
	font-size: 26rpx;
	font-weight: 600;
	text-align: center;
	box-shadow: 0 12rpx 24rpx var(--theme-ring);
}

.apply-btn:active {
	opacity: 0.75;
}

.apply-hint {
	font-size: 22rpx;
	color: #8a8f99;
	margin-top: 16rpx;
	line-height: 1.5;
}

.binding-dark .apply-hint {
	color: #8e8e93;
}
</style>
