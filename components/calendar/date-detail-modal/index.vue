<template>
	<view class="modal-mask" :class="{ 'modal-dark': isDark }" v-if="visible" @tap="$emit('close')">
		<view class="modal-sheet" @tap.stop>
			<!-- 日期标题 -->
			<view class="sheet-head">
				<text class="head-date">{{ month + 1 }}月{{ day }}日</text>
				<text class="head-weekday">{{ weekdayLabel }}</text>
			</view>

			<!-- ====== 日期状态 ====== -->
			<status-picker v-if="!editingEvent" :statuses="statuses" :current-status="currentStatus"
				@select="changeStatus" />

			<!-- ====== 事件列表 ====== -->
			<event-list v-if="!editingEvent" :views="visibleEventViews" :filter-persons="filterPersons"
				:filter="personFilter" :has-events="mergedEvents.length > 0" :persons="persons" :dark="isDark"
				@update:filter="personFilter = $event" @inc="handleInc" @dec="handleDec" @edit="startEdit"
				@remove="handleDelete" />

			<!-- ====== 添加 / 编辑事件 ====== -->
			<event-editor :visible="visible" :year="year" :month="month" :day="day" :persons="persons"
				:raw-events="events" :editing-event="editingEvent" :dark="isDark" @cancel="handleCancel"
				@saved="handleSaved" />

			<!-- 底部 -->
			<view class="sheet-foot">
				<text v-if="mergedEvents.length && !editingEvent" class="foot-link danger" @tap="handleClear">清空全部</text>
				<text class="foot-link" @tap="$emit('close')">关闭</text>
			</view>
		</view>
	</view>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { EVENT_TYPES, DATE_STATUSES } from "@/constants/event-types.js";
import { LEGACY_PERSONS as PERSONS } from "@/constants/persons.js";
import { findPersonById } from "@/utils/person-id.js";
import { isDarkTheme as isDark } from "@/store/theme.js";
import {
	mergeEventsForDisplay,
	buildEventViewRows,
	findEventGroupRecords,
} from "@/selectors/event-view.js";
import {
	changeDiaryStatus,
	incrementDateEvent,
	decrementDateEvent,
	deleteDateEvent,
	clearDateEventsAction,
} from "@/store/diary-actions.js";
import StatusPicker from "./status-picker.vue";
import EventList from "./event-list.vue";
import EventEditor from "./event-editor.vue";

const props = defineProps({
	year: {
		type: Number,
		required: true,
	},
	month: {
		type: Number,
		required: true,
	},
	day: {
		type: Number,
		required: true,
	},
	status: {
		type: String,
		default: "normal",
	},
	events: {
		type: Array,
		default: () => [],
	},
	visible: {
		type: Boolean,
		default: false,
	},
	// 动态人物列表（来自当前用户 + 绑定用户的 identity_tag）
	persons: {
		type: Array,
		default: () => PERSONS,
	},
});

const emit = defineEmits(["close", "refresh"]);

const statuses = DATE_STATUSES;
const types = EVENT_TYPES;

const currentStatus = ref("normal");
const editingEvent = ref(null);
// 事件列表的身份标签筛选，仅前端过滤，不发请求
const personFilter = ref("all");

// 让父组件在加载到最新人物列表后，弹窗中的人物选项能无缝跟随更新
const persons = computed(() => props.persons);

const weekdayLabel = computed(() => {
	const date = new Date(props.year, props.month, props.day);
	return "周" + ["日", "一", "二", "三", "四", "五", "六"][date.getDay()];
});

// 由 props.events 派生展示行（合并规则在 selectors/event-view.js，不再维护本地副本）
const mergedEvents = computed(() =>
	mergeEventsForDisplay(props.events || [], persons.value, types),
);
const eventViews = computed(() => buildEventViewRows(mergedEvents.value, types));

// 筛选项只列出当天事件中实际出现的人物，顺序跟随人物列表
const filterPersons = computed(() => {
	const counts = {};
	mergedEvents.value.forEach((ev) => {
		const id = String(ev.person || "both");
		counts[id] = (counts[id] || 0) + 1;
	});
	const order = persons.value.map((p) => String(p.id));
	return Object.keys(counts)
		.sort((a, b) => {
			const ai = order.indexOf(a);
			const bi = order.indexOf(b);
			return (ai < 0 ? order.length : ai) - (bi < 0 ? order.length : bi);
		})
		.map((id) => {
			const config = findPersonById(id, persons.value);
			return {
				id,
				label: config ? personDisplayText(config) : id,
				color: config ? config.color : "#9B59B6",
			};
		});
});

const visibleEventViews = computed(() =>
	personFilter.value === "all"
		? eventViews.value
		: eventViews.value.filter(
				(item) => String(item.ev.person || "both") === personFilter.value,
			),
);

// 打开弹窗时重置编辑 / 筛选 / 状态；events 由 computed 自动跟随 props
watch(
	() => props.visible,
	(visible) => {
		if (visible) {
			editingEvent.value = null;
			personFilter.value = "all";
			currentStatus.value = props.status || "normal";
		}
	},
	{ immediate: true },
);

// 筛选的人物已不在当天事件中时回退到全部，避免出现无法解释的空列表
watch(mergedEvents, (list) => {
	if (
		personFilter.value !== "all" &&
		!list.some((ev) => String(ev.person) === personFilter.value)
	) {
		personFilter.value = "all";
	}
});

function personDisplayText(person) {
	if (!person) return "共同";
	return person.identity_tag || person.name || "共同";
}

function countableType(typeId) {
	const type = types.find((item) => item.id === typeId);
	return type ? type.countable : false;
}

async function changeStatus(statusId) {
	currentStatus.value = statusId;
	await changeDiaryStatus(props.year, props.month, props.day, statusId);
	emit("refresh");
}

function startEdit(event) {
	editingEvent.value = event;
}

function handleSaved() {
	editingEvent.value = null;
	emit("refresh");
}

function handleCancel() {
	editingEvent.value = null;
}

async function handleInc(event) {
	await incrementDateEvent({
		year: props.year,
		month: props.month,
		day: props.day,
		persons: persons.value,
		event,
	});
	emit("refresh");
}

async function handleDec(event) {
	await decrementDateEvent({
		year: props.year,
		month: props.month,
		day: props.day,
		persons: persons.value,
		event,
	});
	emit("refresh");
}

// 删除类操作统一弹窗二次确认，防止误触
function confirmDelete(title, content, confirmText = "删除") {
	return new Promise((resolve) => {
		uni.showModal({
			title,
			content,
			confirmText,
			confirmColor: "#dd524d",
			success: (res) => resolve(res.confirm),
			fail: () => resolve(false),
		});
	});
}

async function handleDelete(event) {
	// x 号 = 删除整行：可计数的合并行要删掉组内全部记录，不管计数显示几
	const group =
		event.source === "gym" || !countableType(event.type)
			? []
			: findEventGroupRecords(props.events || [], event, persons.value);
	const confirmed = await confirmDelete(
		"删除事件",
		group.length > 1
			? `确定删除「${event.title || "该事件"}」的全部 ${group.length} 条记录吗？此操作不可撤销。`
			: `确定删除「${event.title || "该事件"}」吗？此操作不可撤销。`,
	);
	if (!confirmed) return;

	try {
		await deleteDateEvent({
			year: props.year,
			month: props.month,
			day: props.day,
			persons: persons.value,
			event,
			rawEvents: props.events || [],
		});
	} catch (_) {
		// 请求层已提示错误，保留当前视图
		return;
	}
	emit("refresh");
}

async function handleClear() {
	const confirmed = await confirmDelete(
		"清空全部事件",
		`确定清空当天全部 ${mergedEvents.value.length} 条事件吗？此操作不可撤销。`,
		"清空",
	);
	if (!confirmed) return;
	try {
		await clearDateEventsAction(props.year, props.month, props.day);
	} catch (_) {
		return;
	}
	emit("refresh");
}
</script>

<style lang="scss" scoped>
/* ====== 遮罩 ====== */
.modal-mask {
	position: fixed;
	top: 0;
	right: 0;
	bottom: 0;
	left: 0;
	background: rgba(0, 0, 0, 0.4);
	z-index: 999;
	display: flex;
	align-items: flex-end;
}

/* ====== 面板 ====== */
.modal-sheet {
	background: #fff;
	border-radius: 32rpx 32rpx 0 0;
	width: 100%;
	max-height: 75vh;
	display: flex;
	flex-direction: column;
	padding-bottom: 40rpx;
	overflow-y: auto;
	box-shadow: 0 -8rpx 40rpx rgba(0, 0, 0, 0.06);
}

.modal-dark .modal-sheet {
	background: #1c1c1e;
}

/* ====== 日期标题 ====== */
.sheet-head {
	padding: 36rpx 36rpx 20rpx;
}

.head-date {
	font-size: 44rpx;
	font-weight: 700;
	color: #1a1a1a;
}

.modal-dark .head-date {
	color: #e5e5e7;
}

.head-weekday {
	display: block;
	font-size: 26rpx;
	color: #999;
	margin-top: 4rpx;
}

.modal-dark .head-weekday {
	color: #8e8e93;
}

/* ====== 底部 ====== */
.sheet-foot {
	display: flex;
	justify-content: space-between;
	padding: 16rpx 36rpx 0;
}

.foot-link {
	font-size: 26rpx;
	color: #999;
	padding: 10rpx 0;
	font-weight: 500;
}

.modal-dark .foot-link {
	color: #8e8e93;
}

.foot-link.danger {
	color: #ff3b30;
}
</style>
