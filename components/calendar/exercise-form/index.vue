<template>
	<view class="exercise-form" :class="{ 'exercise-form-dark': dark }">
		<view class="ex-field">
			<text class="ex-label">动作</text>
			<view class="ex-input-wrap">
				<input class="ex-input" v-model="action" placeholder="输入或选择动作，如 卧推、平板支撑、跑步机"
					placeholder-class="ex-placeholder" confirm-type="done" />
			</view>
			<view v-if="suggestions.length" class="ex-suggest">
				<view v-if="historySuggestions.length" class="ex-suggest-list">
					<view v-for="item in historySuggestions" :key="item.name" class="ex-suggest-item"
						:class="{ active: actionKeyword === item.name }" @tap="pickSuggestion(item)">
						<text class="ex-suggest-name">{{ item.name }}</text>
						<text class="ex-type-chip">{{ gymTrackingLabel(item.tracking_type) }}</text>
						<text class="ex-suggest-last">{{ lastRecordLabel(item) }}</text>
					</view>
				</view>
				<view v-if="tagSuggestions.length" class="ex-suggest-tags">
					<view v-for="item in tagSuggestions" :key="item.name" class="ex-suggest-chip"
						:class="{ active: actionKeyword === item.name }" @tap="pickSuggestion(item)">
						<text>{{ item.name }}</text>
						<text class="ex-suggest-chip-type">{{ gymTrackingLabel(item.tracking_type) }}</text>
					</view>
				</view>
			</view>
			<text v-else-if="!searching" class="ex-suggest-empty">没有匹配动作，保存时将按所选类型自动入库</text>
		</view>

		<view class="ex-type-field">
			<text class="ex-label">记录类型</text>
			<view class="ex-type-row">
				<view v-for="option in trackingTypeOptions" :key="option.value" class="ex-type-option"
					:class="{ active: trackingType === option.value, locked: trackingTypeLocked }"
					@tap="selectTrackingType(option.value)">
					{{ option.label }}
				</view>
			</view>
			<text v-if="trackingTypeHint" class="ex-type-hint">{{ trackingTypeHint }}</text>
		</view>

		<view class="ex-metrics">
			<template v-if="trackingType === 'cardio'">
				<view class="ex-metric">
					<text class="ex-label">时长</text>
					<view class="ex-metric-box">
						<input class="ex-metric-input" type="digit" v-model="durationMin" :maxlength="5"
							confirm-type="done" />
						<text class="ex-metric-unit">分钟</text>
					</view>
				</view>
				<view class="ex-metric">
					<text class="ex-label">距离</text>
					<view class="ex-metric-box">
						<input class="ex-metric-input" type="digit" v-model="distanceKm" :maxlength="6"
							placeholder="选填" placeholder-class="ex-placeholder" confirm-type="done" />
						<text class="ex-metric-unit">km</text>
					</view>
				</view>
			</template>
			<template v-else>
				<view class="ex-metric">
					<text class="ex-label">组数</text>
					<view class="ex-metric-box">
						<input class="ex-metric-input" type="number" v-model="setsCount" :maxlength="3"
							confirm-type="done" />
						<text class="ex-metric-unit">组</text>
					</view>
				</view>
				<view class="ex-metric">
					<text class="ex-label">{{ trackingType === "duration" ? "每组时长" : "次数" }}</text>
					<view class="ex-metric-box">
						<input v-if="trackingType === 'duration'" class="ex-metric-input" type="number"
							v-model="durationSec" :maxlength="4" confirm-type="done" />
						<input v-else class="ex-metric-input" type="number" v-model="reps" :maxlength="3"
							confirm-type="done" />
						<text class="ex-metric-unit">{{ trackingType === "duration" ? "秒" : "次" }}</text>
					</view>
				</view>
				<view class="ex-metric">
					<text class="ex-label">{{ trackingType === "duration" ? "负重" : "重量" }}</text>
					<view class="ex-metric-box">
						<input class="ex-metric-input" type="digit" v-model="weight" placeholder="选填"
							placeholder-class="ex-placeholder" confirm-type="done" />
						<text class="ex-metric-unit">kg</text>
					</view>
				</view>
			</template>
		</view>

		<view class="ex-field">
			<text class="ex-label">备注</text>
			<view class="ex-input-wrap">
				<input class="ex-input" v-model="note" placeholder="选填，如 第一个动作、状态不错"
					placeholder-class="ex-placeholder" confirm-type="done" @confirm="handleSubmit" />
			</view>
		</view>

		<view class="ex-submit" @tap="handleSubmit">
			<app-icon name="exercise" :size="32" color="#fff" />
			<text>{{ editing ? "保存修改" : "添加健身记录" }}</text>
		</view>
	</view>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import AppIcon from "@/components/common/app-icon/index.vue";
import { searchGymActions } from "@/api/gym-actions.js";
import {
	parseExerciseTitle,
	formatExerciseTitle,
	formatGymDuration,
	formatGymDistance,
	summarizeGymSets,
	gymTrackingLabel,
} from "@/utils/exercise.js";

const props = defineProps({
	// 旧版运动日记事件编辑时回填的备注文本，挂载时解析为结构化字段
	initialTitle: {
		type: String,
		default: "",
	},
	// 结构化健身记录编辑时回填的字段（action + sets 组明细），优先级高于 initialTitle
	initial: {
		type: Object,
		default: null,
	},
	editing: {
		type: Boolean,
		default: false,
	},
	dark: {
		type: Boolean,
		default: false,
	},
});

// 校验与文本拼装在组件内完成，宿主只负责落库
const emit = defineEmits(["submit"]);

const DEFAULT_SETS = "4";
const DEFAULT_REPS = "10";
const DEFAULT_DURATION_SEC = "60";
const DEFAULT_DURATION_MIN = "30";

const action = ref("");
// 记录形态：命中动作库时跟随库内 tracking_type；新动作由用户自选
// reps 次数 / duration 计时 / cardio 有氧
const trackingType = ref("reps");
const trackingTypeOptions = [
	{ value: "reps", label: "次数" },
	{ value: "duration", label: "计时" },
	{ value: "cardio", label: "有氧" },
];
const setsCount = ref(DEFAULT_SETS);
const reps = ref(DEFAULT_REPS);
const weight = ref("");
const durationSec = ref(DEFAULT_DURATION_SEC);
const durationMin = ref(DEFAULT_DURATION_MIN);
const distanceKm = ref("");
const note = ref("");

const actionKeyword = computed(() => action.value.trim());

// 用最近一次组明细的首组回填重量（有负重时才回填）
function applyWeightFromSets(list) {
	const weighted = list.find((item) => Number(item.weight_kg) > 0);
	weight.value = weighted ? String(Number(weighted.weight_kg)) : "";
}

// 用最近一次组明细回填三种形态的输入值
function applyLastRecord(sets) {
	const list = Array.isArray(sets) ? sets : [];
	if (!list.length) return;
	const first = list[0] || {};
	if (trackingType.value === "reps") {
		setsCount.value = String(list.length);
		if (first.reps != null) reps.value = String(first.reps);
		applyWeightFromSets(list);
		return;
	}
	if (trackingType.value === "duration") {
		setsCount.value = String(list.length);
		if (first.duration_sec != null) {
			durationSec.value = String(first.duration_sec);
		}
		applyWeightFromSets(list);
		return;
	}
	const duration = list.reduce(
		(sum, item) => sum + (Number(item.duration_sec) || 0),
		0,
	);
	const distance = list.reduce(
		(sum, item) => sum + (Number(item.distance_m) || 0),
		0,
	);
	if (duration > 0) {
		durationMin.value = String(Number((duration / 60).toFixed(1)));
	}
	distanceKm.value =
		distance > 0 ? String(Number((distance / 1000).toFixed(2))) : "";
}

function fillFromSource() {
	action.value = "";
	trackingType.value = "reps";
	setsCount.value = DEFAULT_SETS;
	reps.value = DEFAULT_REPS;
	weight.value = "";
	durationSec.value = DEFAULT_DURATION_SEC;
	durationMin.value = DEFAULT_DURATION_MIN;
	distanceKm.value = "";
	note.value = "";

	// 结构化健身记录直接回填组明细，无需再从文本解析
	if (props.initial && props.initial.action) {
		const source = props.initial;
		action.value = source.action;
		note.value = source.note || "";
		const list = Array.isArray(source.sets) ? source.sets : [];
		// 优先使用记录携带的动作类型提示，缺失时按组明细形态推断
		const hintedType = ["reps", "duration", "cardio"].includes(source.trackingType)
			? source.trackingType
			: "";
		trackingType.value =
			hintedType ||
			(list.some((item) => Number(item.distance_m) > 0)
				? "cardio"
				: list.some((item) => Number(item.duration_sec) > 0)
					? "duration"
					: "reps");
		applyLastRecord(list);
		return;
	}

	const parsed = parseExerciseTitle(props.initialTitle);
	if (!parsed) return;
	action.value = parsed.action;
	if (parsed.hasMetrics) {
		setsCount.value = parsed.sets;
		reps.value = parsed.reps;
	}
	weight.value = parsed.weight;
	note.value = parsed.note;
}

fillFromSource();
watch(
	() => [props.initialTitle, props.initial],
	() => fillFromSource(),
);

// 动作库联想：输入停顿 250ms 后搜索，过期结果直接丢弃
const suggestions = ref([]);
const searching = ref(false);
let searchTimer = null;
let searchSeq = 0;

// 无历史的动作按 tag 平铺，有上次训练记录的才占一整行展示详情
const tagSuggestions = computed(() => suggestions.value.filter((item) => !item.last_record));
const historySuggestions = computed(() => suggestions.value.filter((item) => item.last_record));

// 输入与动作库精确匹配时类型由动作库维护，未命中时允许为新动作自选类型
const libraryMatch = computed(() =>
	suggestions.value.find((item) => item.name === actionKeyword.value),
);
const trackingTypeLocked = computed(() => Boolean(libraryMatch.value));
const trackingTypeHint = computed(() => {
	if (trackingTypeLocked.value) return "";
	if (!actionKeyword.value) return "新动作将按所选类型自动入库";
	return `动作库暂无此动作，将按「${gymTrackingLabel(trackingType.value)}」自动入库`;
});

function selectTrackingType(value) {
	if (trackingTypeLocked.value) {
		toast("类型由动作库维护，可换个动作名称自选类型");
		return;
	}
	trackingType.value = value;
}

async function loadSuggestions(keyword) {
	const seq = ++searchSeq;
	searching.value = true;
	try {
		const list = await searchGymActions(keyword, 6);
		if (seq !== searchSeq) return;
		suggestions.value = (list || []).map((item) => ({
			name: item.name,
			tracking_type: item.tracking_type || "reps",
			last_record: item.last_record || null,
		}));
	} catch (_) {
		// 搜索失败时保留当前联想结果，不打断录入
	}
	finally {
		if (seq === searchSeq) searching.value = false;
	}
}

// 「上次 11-22 · 4组×10次 · 60kg」「上次 11-22 · 30分钟 · 5km」，按记录形态自动选择文本
function lastRecordLabel(item) {
	const record = item.last_record;
	const date = String((record && record.date) || "").slice(5);
	const summary = summarizeGymSets(record ? record.sets : [], item.tracking_type);
	return `上次 ${date}${summary.text ? " · " + summary.text : ""}`;
}

// 点选动作：切换记录形态并带入最近一次的组明细；编辑已有记录时保留原值
function pickSuggestion(item) {
	action.value = item.name;
	trackingType.value = item.tracking_type || "reps";
	if (props.editing || !item.last_record) return;
	applyLastRecord(item.last_record.sets);
}

// 输入的名称与联想项完全一致时，自动切换为该动作的记录形态
watch([actionKeyword, suggestions], () => {
	if (!actionKeyword.value) return;
	const match = libraryMatch.value;
	if (match) trackingType.value = match.tracking_type || "reps";
});

watch(actionKeyword, (keyword) => {
	clearTimeout(searchTimer);
	searchTimer = setTimeout(() => loadSuggestions(keyword), 250);
});

onMounted(() => loadSuggestions(actionKeyword.value));
onBeforeUnmount(() => clearTimeout(searchTimer));

function toast(title) {
	uni.showToast({ title, icon: "none" });
}

// 重量输入为选填：空表示自重/不适用；填写则必须是正数
function readWeightInput() {
	const text = weight.value.trim();
	if (!text) return { value: null };
	const value = parseFloat(text);
	if (!Number.isFinite(value) || value <= 0) return { error: true };
	return { value: Number(value.toFixed(2)) };
}

function handleSubmit() {
	if (!actionKeyword.value) {
		toast("请输入动作名称");
		return;
	}
	const noteText = note.value.trim();
	const weightInput = readWeightInput();
	if (weightInput.error) {
		toast("重量填写有误");
		return;
	}

	let sets = [];
	let title = "";

	if (trackingType.value === "cardio") {
		const minutes = parseFloat(durationMin.value);
		if (!Number.isFinite(minutes) || minutes <= 0) {
			toast("请填写时长");
			return;
		}
		const durationSecValue = Math.round(minutes * 60);
		if (durationSecValue > 86400) {
			toast("时长超过 24 小时");
			return;
		}
		const distanceText = distanceKm.value.trim();
		const distanceValue = parseFloat(distanceText);
		if (distanceText && (!Number.isFinite(distanceValue) || distanceValue <= 0)) {
			toast("距离填写有误");
			return;
		}
		const distanceMValue = distanceText ? Math.round(distanceValue * 1000) : 0;
		const set = { duration_sec: durationSecValue };
		if (distanceMValue > 0) set.distance_m = distanceMValue;
		sets = [set];
		title = [
			actionKeyword.value,
			formatGymDuration(durationSecValue),
			distanceMValue > 0 ? formatGymDistance(distanceMValue) : "",
			noteText,
		]
			.filter(Boolean)
			.join(" · ");
	} else if (trackingType.value === "duration") {
		const countValue = parseInt(setsCount.value, 10);
		if (!countValue || countValue <= 0) {
			toast("请填写组数");
			return;
		}
		const seconds = parseInt(durationSec.value, 10);
		if (!seconds || seconds <= 0) {
			toast("请填写每组时长（秒）");
			return;
		}
		if (seconds > 86400) {
			toast("时长超过 24 小时");
			return;
		}
		const setBase = { duration_sec: seconds };
		if (weightInput.value != null) setBase.weight_kg = weightInput.value;
		sets = Array.from({ length: countValue }, () => ({ ...setBase }));
		title = [
			actionKeyword.value,
			`${countValue}组×${formatGymDuration(seconds)}`,
			weightInput.value != null ? `${weightInput.value}kg` : "",
			noteText,
		]
			.filter(Boolean)
			.join(" · ");
	} else {
		const countValue = parseInt(setsCount.value, 10);
		if (!countValue || countValue <= 0) {
			toast("请填写组数");
			return;
		}
		const repsValue = parseInt(reps.value, 10);
		if (!repsValue || repsValue <= 0) {
			toast("请填写次数");
			return;
		}
		const setBase = { reps: repsValue };
		if (weightInput.value != null) setBase.weight_kg = weightInput.value;
		sets = Array.from({ length: countValue }, () => ({ ...setBase }));
		title = formatExerciseTitle({
			action: actionKeyword.value,
			sets: countValue,
			reps: repsValue,
			weight: weightInput.value != null ? weightInput.value : "",
			note: noteText,
		});
	}

	// 同时输出结构化组明细与可读文本：
	// 新记录走健身记录接口存 sets；旧版运动日记编辑仍用 title 回写备注。
	// trackingType 供后端为动作库缺失的新动作确定入库类型。
	emit("submit", {
		title,
		action: actionKeyword.value,
		trackingType: trackingType.value,
		sets,
		note: noteText,
	});
}

// 保存成功后保留组次，便于连续记录下一个动作
function resetAfterAdd() {
	action.value = "";
	trackingType.value = "reps";
	weight.value = "";
	distanceKm.value = "";
	note.value = "";
}

defineExpose({ resetAfterAdd });
</script>

<style lang="scss" scoped>
.exercise-form {
	background: #f8f8f8;
	border-radius: 20rpx;
	padding: 24rpx;
}

.exercise-form-dark {
	background: #2c2c2e;
}

.ex-field {
	margin-bottom: 22rpx;
}

.ex-label {
	display: block;
	font-size: 22rpx;
	color: #999;
	margin-bottom: 12rpx;
}

.exercise-form-dark .ex-label {
	color: #8e8e93;
}

.ex-suggest-tags {
	display: flex;
	flex-wrap: wrap;
	margin-top: 12rpx;
	margin-bottom: -12rpx;
}

.ex-suggest-chip {
	display: flex;
	align-items: center;
	padding: 8rpx 22rpx;
	border-radius: 20rpx;
	border: 1rpx solid #e5e5e5;
	background: #fff;
	color: #666;
	font-size: 24rpx;
	margin: 0 12rpx 12rpx 0;
}

.ex-suggest-chip-type {
	margin-left: 8rpx;
	font-size: 20rpx;
	opacity: 0.65;
}

.exercise-form-dark .ex-suggest-chip {
	background: #3a3a3c;
	border-color: #48484a;
	color: #a1a1a6;
}

.ex-suggest-chip.active {
	background: rgba(76, 175, 80, 0.12);
	border-color: $cal-event-exercise;
	color: #388e3c;
	font-weight: 600;
}

.exercise-form-dark .ex-suggest-chip.active {
	background: rgba(76, 175, 80, 0.22);
	border-color: $cal-event-exercise;
	color: #81c784;
}

.ex-suggest-list {
	margin-top: 12rpx;
	border: 1rpx solid #e5e5e5;
	border-radius: 16rpx;
	overflow: hidden;
}

.exercise-form-dark .ex-suggest-list {
	border-color: #48484a;
}

.ex-suggest-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 16rpx 24rpx;
	background: #fff;
	border-bottom: 1rpx solid #f0f0f0;
}

.ex-suggest-item:last-child {
	border-bottom: none;
}

.exercise-form-dark .ex-suggest-item {
	background: #3a3a3c;
	border-bottom-color: #48484a;
}

.ex-suggest-item.active {
	background: rgba(76, 175, 80, 0.12);
}

.exercise-form-dark .ex-suggest-item.active {
	background: rgba(76, 175, 80, 0.22);
}

.ex-suggest-name {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-size: 26rpx;
	color: #333;
}

.exercise-form-dark .ex-suggest-name {
	color: #e5e5e7;
}

.ex-suggest-item.active .ex-suggest-name {
	color: #388e3c;
	font-weight: 600;
}

.exercise-form-dark .ex-suggest-item.active .ex-suggest-name {
	color: #81c784;
}

.ex-suggest-last {
	flex-shrink: 0;
	margin-left: 16rpx;
	font-size: 22rpx;
	color: #999;
}

.exercise-form-dark .ex-suggest-last {
	color: #8e8e93;
}

.ex-suggest-empty {
	display: block;
	margin-top: 12rpx;
	font-size: 22rpx;
	color: #999;
}

.exercise-form-dark .ex-suggest-empty {
	color: #8e8e93;
}

.ex-type-chip {
	flex-shrink: 0;
	margin-left: 12rpx;
	padding: 2rpx 10rpx;
	border-radius: 8rpx;
	font-size: 20rpx;
	font-weight: 600;
	color: #388e3c;
	background: rgba(76, 175, 80, 0.12);
}

.exercise-form-dark .ex-type-chip {
	color: #81c784;
	background: rgba(76, 175, 80, 0.22);
}

.ex-type-field {
	margin-bottom: 22rpx;
}

.ex-type-row {
	display: flex;
}

.ex-type-option {
	flex: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	height: 64rpx;
	margin-right: 12rpx;
	border: 1rpx solid #e5e5e5;
	border-radius: 16rpx;
	background: #fff;
	font-size: 24rpx;
	color: #666;
}

.ex-type-option:last-child {
	margin-right: 0;
}

.exercise-form-dark .ex-type-option {
	background: #3a3a3c;
	border-color: #48484a;
	color: #a1a1a6;
}

.ex-type-option.active {
	background: rgba(76, 175, 80, 0.12);
	border-color: $cal-event-exercise;
	color: #388e3c;
	font-weight: 600;
}

.exercise-form-dark .ex-type-option.active {
	background: rgba(76, 175, 80, 0.22);
	color: #81c784;
}

.ex-type-option.locked {
	opacity: 0.72;
}

.ex-type-hint {
	display: block;
	margin-top: 10rpx;
	font-size: 22rpx;
	color: #999;
}

.exercise-form-dark .ex-type-hint {
	color: #8e8e93;
}

.ex-metrics {
	display: flex;
	margin-bottom: 22rpx;
}

.ex-metric {
	flex: 1;
	min-width: 0;
	margin-right: 16rpx;
}

.ex-metric:last-child {
	margin-right: 0;
}

.ex-metric-box {
	display: flex;
	align-items: center;
	height: 72rpx;
	padding: 0 20rpx;
	background: #fff;
	border: 1rpx solid #e5e5e5;
	border-radius: 16rpx;
}

.exercise-form-dark .ex-metric-box {
	background: #3a3a3c;
	border-color: #48484a;
}

.ex-metric-input {
	flex: 1;
	min-width: 0;
	height: 72rpx;
	text-align: center;
	font-size: 28rpx;
	font-weight: 600;
	color: #1a1a1a;
}

.exercise-form-dark .ex-metric-input {
	color: #e5e5e7;
}

.ex-metric-unit {
	font-size: 22rpx;
	color: #999;
	margin-left: 4rpx;
}

.exercise-form-dark .ex-metric-unit {
	color: #8e8e93;
}

.ex-input-wrap {
	display: flex;
	align-items: center;
	height: 72rpx;
	background: #fff;
	border: 1rpx solid #e5e5e5;
	border-radius: 16rpx;
	padding: 0 24rpx;
}

.exercise-form-dark .ex-input-wrap {
	background: #3a3a3c;
	border-color: #48484a;
}

.ex-input {
	flex: 1;
	height: 72rpx;
	font-size: 26rpx;
	color: #1a1a1a;
}

.exercise-form-dark .ex-input {
	color: #e5e5e7;
}

.ex-placeholder {
	color: #bbb;
	font-size: 26rpx;
}

.exercise-form-dark .ex-placeholder {
	color: #636366;
}

.ex-submit {
	display: flex;
	align-items: center;
	justify-content: center;
	height: 80rpx;
	margin-top: 28rpx;
	border-radius: 40rpx;
	background: linear-gradient(135deg, $cal-event-exercise, #66bb6a);
	color: #fff;
	font-size: 28rpx;
	font-weight: 600;
	box-shadow: 0 10rpx 20rpx rgba(76, 175, 80, 0.2);
}

.ex-submit:active {
	opacity: 0.85;
}

.ex-submit text {
	margin-left: 10rpx;
}
</style>
