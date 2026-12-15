<template>
	<view class="stats-page" :class="[pageThemeClass, { 'stats-dark': isDark }]">
		<!-- 头部：标题居中，右侧周期胶囊 -->
		<page-header title="统计" @back="goBack">
			<template #right>
				<view class="period">
					<view class="period-pill" @tap="togglePeriodMenu">
						<text>{{ currentPeriod.label }}</text>
						<text class="period-caret">▾</text>
					</view>
					<view v-if="periodMenuOpen" class="period-menu">
						<view v-for="item in PERIODS" :key="item.id" class="period-option"
							:class="{ 'period-option--on': period === item.id }" @tap="selectPeriod(item.id)">
							{{ item.label }}
						</view>
					</view>
				</view>
			</template>
		</page-header>

		<!-- 点击空白处收起周期菜单 -->
		<view v-if="periodMenuOpen" class="period-mask" @tap="periodMenuOpen = false"></view>

		<text class="stats-range">{{ rangeText }}</text>

		<!-- 视图切换 -->
		<view class="stats-tabs">
			<view v-for="item in TABS" :key="item.id" class="stats-tab"
				:class="{ 'stats-tab--on': tab === item.id }" @tap="switchTab(item.id)">{{ item.label }}</view>
		</view>

		<view v-if="loaded" class="stats-view">
			<stats-overview v-if="tab === 'overview'" :data="overviewData" />
			<stats-gym v-else-if="tab === 'gym'" :events="periodEvents" :persons="persons" :period-id="period"
				:dark="isDark" />
			<stats-body v-else-if="tab === 'body'" :records="periodBodyRecords" :dark="isDark" />
			<stats-records v-else :events="periodEvents" :persons="persons" />
		</view>
	</view>
</template>

<script setup>
/**
 * 统计页
 *
 * 页面只负责：头部 + 周期选择 + 视图切换 + 取数。
 * 聚合口径统一在 selectors/stats.js，四个视图组件只做呈现。
 */
import { ref, computed } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { loadPersons } from "@/store/persons.js";
import { loadStatsData } from "@/store/stats.js";
import { buildOverview } from "@/selectors/stats.js";
import { formatRangeText } from "@/utils/date.js";
import { usePageTheme } from "@/composables/use-page-theme.js";
import PageHeader from "@/components/common/page-header/index.vue";
import StatsOverview from "@/components/stats/stats-overview/index.vue";
import StatsGym from "@/components/stats/stats-gym/index.vue";
import StatsBody from "@/components/stats/stats-body/index.vue";
import StatsRecords from "@/components/stats/stats-records/index.vue";

const PERIODS = [
	{ id: "week", label: "本周" },
	{ id: "month", label: "本月" },
	{ id: "lastMonth", label: "上个月" },
];

const TABS = [
	{ id: "overview", label: "概览" },
	{ id: "gym", label: "运动" },
	{ id: "body", label: "身体" },
	{ id: "records", label: "记录" },
];

const { isDark, pageThemeClass } = usePageTheme();
const tab = ref("overview");
const period = ref("week");
const periodMenuOpen = ref(false);
const loaded = ref(false);

const persons = ref([]);
const events = ref({ week: [], month: [], lastMonth: [] });
const bodyRecords = ref({ week: [], month: [], lastMonth: [] });
const activeDays = ref({ week: 0, month: 0, lastMonth: 0 });
const ranges = ref({});

const currentPeriod = computed(
	() => PERIODS.find((item) => item.id === period.value) || PERIODS[0],
);

const rangeText = computed(() => {
	const range = ranges.value[period.value];
	return range ? formatRangeText(range[0], range[1]) : "";
});

const periodEvents = computed(() => events.value[period.value] || []);
const periodBodyRecords = computed(() => bodyRecords.value[period.value] || []);

const overviewData = computed(() =>
	buildOverview(
		periodEvents.value,
		persons.value,
		activeDays.value[period.value] || 0,
	),
);

function togglePeriodMenu() {
	periodMenuOpen.value = !periodMenuOpen.value;
}

function selectPeriod(id) {
	period.value = id;
	periodMenuOpen.value = false;
}

function switchTab(id) {
	tab.value = id;
	periodMenuOpen.value = false;
}

function goBack() {
	uni.navigateBack();
}

// 先拉人物再拉统计，保证分组使用最新人物列表而不是兜底常量
async function refreshStats() {
	persons.value = await loadPersons();
	const data = await loadStatsData();
	events.value = data.events;
	bodyRecords.value = data.bodyRecords;
	activeDays.value = data.activeDays;
	ranges.value = data.ranges;
	loaded.value = true;
}

// 首次进入与从其他页面返回时都刷新，避免展示旧统计
onShow(() => {
	refreshStats();
});
</script>

<style lang="scss" scoped>
/* ====== 页面级设计变量：浅色一份、深色一份 ======
   子组件只读变量，深色只在这里换一套值，避免逐条覆盖。 */
.stats-page {
	--stats-card: #ffffff;
	--stats-text-1: #1a1a1a;
	--stats-text-2: #6b6b76;
	--stats-text-3: #a6a6b2;
	--stats-line: rgba(0, 0, 0, 0.06);
	--stats-chip: #faf9fd;
	--stats-chip-line: #ece8f7;
	--stats-strip: rgba(255, 255, 255, 0.72);
	--stats-ghost-line: rgba(147, 137, 222, 0.34);
	--stats-ghost-text: #8479d2;
	--stats-card-shadow: 0 16rpx 48rpx rgba(147, 137, 222, 0.1);
	--stats-soft-shadow: 0 4rpx 20rpx rgba(147, 137, 222, 0.08);
	--stats-track: #f3f1f9;

	min-height: 100vh;
	padding-bottom: calc(60rpx + env(safe-area-inset-bottom));
	background: linear-gradient(180deg,
			var(--theme-page-top) 0%,
			var(--theme-page-mid) 220rpx,
			var(--theme-page-bottom) 100%);
}

.stats-dark {
	--stats-card: #2a2733;
	--stats-text-1: #ececf1;
	--stats-text-2: #a9a6b8;
	--stats-text-3: #77748a;
	--stats-line: #38343f;
	--stats-chip: #33303c;
	--stats-chip-line: #3e3a48;
	--stats-strip: rgba(42, 39, 51, 0.82);
	--stats-ghost-line: rgba(179, 168, 240, 0.38);
	--stats-ghost-text: #b3a8f0;
	--stats-card-shadow: 0 16rpx 48rpx rgba(0, 0, 0, 0.32);
	--stats-soft-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.24);
	--stats-track: #3a3644;

	background: linear-gradient(180deg,
			var(--theme-page-top-dark) 0%,
			var(--theme-page-mid-dark) 220rpx,
			var(--theme-page-bottom-dark) 100%);
}

/* ====== 周期胶囊（header 右侧 slot）====== */
.period {
	position: relative;
}

.period-pill {
	display: flex;
	align-items: center;
	font-size: 26rpx;
	font-weight: 500;
	padding: 10rpx 24rpx;
	border-radius: 999rpx;
	border: 2rpx solid var(--stats-ghost-line);
	color: var(--stats-ghost-text);
}

.period-caret {
	font-size: 20rpx;
	margin-left: 8rpx;
}

.period-menu {
	position: absolute;
	right: 0;
	top: 100%;
	margin-top: 12rpx;
	z-index: 30;
	min-width: 220rpx;
	padding: 12rpx;
	border-radius: 28rpx;
	background: var(--stats-card);
	box-shadow: 0 24rpx 56rpx rgba(60, 50, 110, 0.18);
}

.period-option {
	padding: 18rpx 24rpx;
	border-radius: 20rpx;
	font-size: 28rpx;
	color: var(--stats-text-1);
}

.period-option--on {
	color: var(--theme-primary-strong);
	font-weight: 600;
}

.period-mask {
	position: fixed;
	left: 0;
	right: 0;
	top: 0;
	bottom: 0;
	z-index: 20;
}

/* ====== 日期范围 ====== */
.stats-range {
	display: block;
	padding: 0 24rpx 24rpx;
	font-size: 24rpx;
	color: var(--stats-text-3);
}

/* ====== 视图切换 ====== */
.stats-tabs {
	display: flex;
	margin: 0 24rpx 28rpx;
	padding: 8rpx;
	border-radius: 36rpx;
	background: var(--stats-strip);
	box-shadow: var(--stats-soft-shadow);
}

.stats-tab {
	flex: 1;
	text-align: center;
	font-size: 26rpx;
	font-weight: 500;
	color: var(--stats-text-2);
	padding: 16rpx 0;
	border-radius: 28rpx;
}

.stats-tab--on {
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
	font-weight: 600;
	box-shadow: 0 8rpx 20rpx var(--theme-ring);
}

/* ====== 内容区 ======
   左右 24rpx + 卡片内边距 32rpx，正好留出 638rpx，
   与 trend-line-chart 的绘图区宽度一致，避免折线图溢出。 */
.stats-view {
	padding: 0 24rpx;
}
</style>
