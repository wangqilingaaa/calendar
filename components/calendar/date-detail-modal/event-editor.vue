<template>
	<view class="block">
		<view class="block-title">
			<text>{{ editingEvent ? "编辑事件" : "添加" }}</text>
			<text v-if="editingEvent" class="block-title-hint">— {{ editingEvent.title }}</text>
			<text v-if="editingGroupCount > 1" class="block-title-hint">（共 {{ editingGroupCount }} 条，一起修改）</text>
			<text v-if="editingEvent" class="block-title-action" @tap="cancelEdit">取消</text>
		</view>

		<!-- 编辑时可跨天修改日期 -->
		<view v-if="editingEvent" class="edit-date-row">
			<text class="edit-date-label">日期</text>
			<picker class="edit-date-picker" mode="date" :value="editDate" @change="onEditDateChange">
				<view class="edit-date-box">
					<text class="edit-date-text">{{ editDate }}</text>
					<text class="edit-date-arrow">›</text>
				</view>
			</picker>
		</view>

		<!-- 人物选择 -->
		<view class="person-row">
			<view v-for="p in persons" :key="p.id" class="person-chip" :class="{ active: addPerson === p.id }" :style="addPerson === p.id
				? {
					backgroundColor: p.color,
					borderColor: p.color,
					color: '#fff',
				}
				: {
					color: p.color,
					borderColor: p.color + '60',
				}
				" @tap="addPerson = p.id">
				<text>{{ personDisplayText(p) }}</text>
			</view>
		</view>

		<!-- 类型选择（结构化健身记录编辑时类型固定为运动，不允许切换） -->
		<scroll-view v-if="!isGymEditing" scroll-x class="type-scroll" :show-scrollbar="false">
			<view class="type-row">
				<view v-for="t in types" :key="t.id" class="type-chip" :class="{ active: addType === t.id }"
					:style="addType === t.id ? { borderColor: t.color } : {}" @tap="addType = t.id">
					<app-icon :name="t.id" :size="32" :color="addType === t.id ? t.color : '#999'" />
					<text :style="addType === t.id
						? { color: t.color }
						: { color: '#999' }">{{ t.name }}</text>
				</view>
			</view>
		</scroll-view>

		<!-- 类型专属录入表单（如运动）；未注册的类型走默认单行输入 -->
		<component v-if="activeTypeForm" :is="activeTypeForm" ref="typeFormRef" :key="typeFormKey"
			:initial-title="typeFormDraft" :initial="typeFormInitial" :editing="Boolean(editingEvent)" :dark="dark"
			@submit="handleTypeFormSubmit" />
		<template v-else>
			<view class="add-bar">
				<input class="add-input" v-model="addTitle" placeholder="备注（选填）" confirm-type="done"
					@confirm="doAdd" />
				<text v-if="!editingEvent" class="add-btn" @tap="doAdd">+</text>
			</view>
			<view v-if="editingEvent" class="edit-submit" @tap="doAdd">保存修改</view>
		</template>
	</view>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { EVENT_TYPES } from "@/constants/event-types.js";
import { getUser } from "@/store/auth.js";
import { dateKey } from "@/utils/date.js";
import { normalizePersonId } from "@/utils/person-id.js";
import {
	findEventGroupRecords,
} from "@/selectors/event-view.js";
import {
	saveDiaryEventAction,
	saveGymRecordAction,
} from "@/store/diary-actions.js";
import AppIcon from "@/components/common/app-icon/index.vue";
import ExerciseForm from "@/components/calendar/exercise-form/index.vue";

const props = defineProps({
	visible: { type: Boolean, default: false },
	year: { type: Number, required: true },
	month: { type: Number, required: true },
	day: { type: Number, required: true },
	persons: { type: Array, default: () => [] },
	// 当天原始事件（用于判断合并组条数，不直接修改）
	rawEvents: { type: Array, default: () => [] },
	editingEvent: { type: Object, default: null },
	dark: { type: Boolean, default: false },
});

const emit = defineEmits(["cancel", "saved"]);

const types = EVENT_TYPES;

// 当前角色身份默认选中数据库 user.id；identity_tag 仅用于展示，不参与主键流转。
const me = getUser();
const myPersonId = (me && me.id) || "both";

const addType = ref("water");
const addTitle = ref("");
const addPerson = ref(myPersonId);
const editDate = ref("");
const saving = ref(false);

// 事件类型 → 专属录入表单组件。
// 新增模块表单时只需在此注册（组件内自行校验并 emit submit），模板无需改动。
const TYPE_FORM_COMPONENTS = {
	exercise: ExerciseForm,
};

const activeTypeForm = computed(
	() => TYPE_FORM_COMPONENTS[addType.value] || null,
);

// 结构化健身记录的类型固定为运动，编辑时隐藏类型切换，避免改走日记接口
const isGymEditing = computed(
	() => Boolean(props.editingEvent) && props.editingEvent.source === "gym",
);

// 专属表单的编辑回填数据；编辑对象或类型变化时通过 key 重建表单
const typeFormDraft = ref("");
const typeFormInitial = ref(null);
const typeFormRef = ref(null);
const typeFormKey = computed(() =>
	props.editingEvent
		? `${addType.value}:${props.editingEvent.id}`
		: `${addType.value}:new`,
);

/** 编辑中的合并行一共对应多少条记录（>1 时在标题旁提示「一起修改」） */
const editingGroupCount = computed(() => {
	const ev = props.editingEvent;
	if (!ev || ev.source === "gym") return 1;
	const type = types.find((item) => item.id === ev.type);
	if (!type || !type.countable) return 1;
	const group = findEventGroupRecords(props.rawEvents, ev, props.persons);
	return Math.max(1, group.length);
});

function currentDateKey() {
	return dateKey(props.year, props.month, props.day);
}

function personDisplayText(person) {
	if (!person) return "共同";
	return person.identity_tag || person.name || "共同";
}

function resetAddForm() {
	addTitle.value = "";
	addType.value = "water";
	addPerson.value = myPersonId;
	editDate.value = "";
	typeFormDraft.value = "";
	typeFormInitial.value = null;
}

// 打开弹窗时重置新增表单
watch(
	() => props.visible,
	(visible) => {
		if (visible && !props.editingEvent) resetAddForm();
	},
	{ immediate: true },
);

// 进入编辑：回填人物 / 类型 / 专属表单字段
function fillFromEvent(event) {
	editDate.value = currentDateKey();
	addPerson.value = normalizePersonId(event.person || "both", props.persons);
	addType.value = event.type;
	addTitle.value = "";
	typeFormDraft.value = "";
	typeFormInitial.value = null;

	const title = event.title || "";
	const type = types.find((item) => item.id === event.type);

	if (TYPE_FORM_COMPONENTS[event.type]) {
		if (event.source === "gym") {
			typeFormInitial.value = {
				action: event.action || "",
				sets: Array.isArray(event.sets) ? event.sets : [],
				trackingType: event.trackingType || "",
				note: event.note || "",
			};
		} else {
			typeFormDraft.value = title;
		}
		return;
	}

	// 标题等于类型名时说明原记录没有备注，输入框保持为空
	if (title && (!type || title !== type.name)) {
		addTitle.value = title;
	}
}

watch(
	() => props.editingEvent,
	(ev) => {
		if (ev) {
			fillFromEvent(ev);
		} else {
			resetAddForm();
		}
	},
);

function cancelEdit() {
	if (saving.value) return;
	emit("cancel");
	resetAddForm();
}

function onEditDateChange(event) {
	editDate.value = event.detail.value;
}

function notifyMoved(movedDate) {
	if (movedDate) {
		uni.showToast({ title: "已移动到所选日期", icon: "none" });
	}
}

async function doAdd() {
	if (!addType.value || saving.value) return;
	const type = types.find((item) => item.id === addType.value);
	const title = addTitle.value.trim() || (type ? type.name : "");
	if (await saveEvent(title)) addTitle.value = "";
}

// 保存日记事件（新增 / 编辑）；返回 true 表示已写入成功
async function saveEvent(title) {
	saving.value = true;
	const res = await saveDiaryEventAction({
		year: props.year,
		month: props.month,
		day: props.day,
		persons: props.persons,
		personId: addPerson.value,
		typeId: addType.value,
		title,
		date: editDate.value || currentDateKey(),
		original: props.editingEvent,
		rawEvents: props.rawEvents,
	});
	saving.value = false;

	if (!res.ok) return false;
	if (res.unchanged) {
		// 没有任何修改：退出编辑，不请求刷新
		emit("cancel");
		resetAddForm();
		return false;
	}
	if (props.editingEvent) {
		// 编辑保存：重置表单，父组件收到 saved 后退出编辑并刷新
		resetAddForm();
		notifyMoved(res.movedDate);
	}
	emit("saved");
	return true;
}

// 专属表单提交：校验与字段整理由表单组件完成，这里按记录来源分流落库
async function handleTypeFormSubmit(payload) {
	if (saving.value) return;
	const wasEditing = Boolean(props.editingEvent);
	const isGymEvent = wasEditing && props.editingEvent.source === "gym";

	if (!wasEditing || isGymEvent) {
		// 新增运动记录与结构化记录编辑统一走健身记录接口
		const res = await saveGymRecord(payload, isGymEvent);
		if (!res || !res.ok || res.unchanged) return;
	} else {
		// 旧版运动日记事件沿用文本备注回写日记
		if (!(await saveEvent(payload.title))) return;
	}

	// 新增后保留组次，便于连续记录下一个动作
	const formRef = typeFormRef.value;
	if (!wasEditing && formRef && typeof formRef.resetAfterAdd === "function") {
		formRef.resetAfterAdd();
	}
}

// 健身记录的新增 / 编辑入口
async function saveGymRecord(payload, isEditing) {
	saving.value = true;
	const res = await saveGymRecordAction({
		year: props.year,
		month: props.month,
		day: props.day,
		persons: props.persons,
		personId: addPerson.value,
		date: editDate.value || currentDateKey(),
		payload,
		original: isEditing ? props.editingEvent : null,
	});
	saving.value = false;

	if (!res.ok) return res;
	if (res.unchanged) {
		// 没有任何修改：退出编辑，不请求刷新
		emit("cancel");
		resetAddForm();
		return res;
	}
	if (isEditing) {
		resetAddForm();
		notifyMoved(res.movedDate);
	}
	emit("saved");
	return res;
}
</script>

<style lang="scss" scoped>
@import "./section.scss";

.block-title-hint {
	flex: 1;
	min-width: 0;
	margin-left: 10rpx;
	font-size: 22rpx;
	font-weight: 400;
	color: #999;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.block-title-action {
	flex-shrink: 0;
	margin-left: 16rpx;
	font-size: 24rpx;
	font-weight: 500;
	color: #999;
}

.modal-dark .block-title-hint,
.modal-dark .block-title-action {
	color: #8e8e93;
}

/* ====== 人物选择 ====== */
.person-row {
	display: flex;
	margin-bottom: 20rpx;
}

.person-chip {
	padding: 10rpx 28rpx;
	border-radius: 24rpx;
	border: 1px solid #ddd;
	font-size: 24rpx;
	margin-right: 16rpx;
}

.person-chip.active {
	font-weight: 600;
}

/* ====== 类型选择 ====== */
.type-scroll {
	white-space: nowrap;
	margin-bottom: 20rpx;
}

.type-row {
	display: inline-flex;
}

.type-chip {
	display: inline-flex;
	flex-direction: column;
	justify-content: center;
	text-align: center;
	align-items: center;
	padding: 12rpx 20rpx;
	border-radius: 24rpx;
	border: 1px solid #eee;
	font-size: 24rpx;
	white-space: nowrap;
	margin-right: 10rpx;
}

.type-chip.active {
	background: #f5f5f5;
}

.modal-dark .type-chip.active {
	background: #2c2c2e;
}

/* ====== 编辑日期 ====== */
.edit-date-row {
	margin-bottom: 20rpx;
}

.edit-date-label {
	display: block;
	font-size: 22rpx;
	color: #999;
	margin-bottom: 12rpx;
}

.modal-dark .edit-date-label {
	color: #8e8e93;
}

.edit-date-picker {
	display: block;
}

.edit-date-box {
	display: flex;
	align-items: center;
	justify-content: space-between;
	width: 100%;
	height: 72rpx;
	padding: 0 24rpx;
	box-sizing: border-box;
	background: #f8f8f8;
	border-radius: 16rpx;
}

.modal-dark .edit-date-box {
	background: #2c2c2e;
}

.edit-date-text {
	font-size: 26rpx;
	color: #1a1a1a;
}

.modal-dark .edit-date-text {
	color: #e5e5e7;
}

.edit-date-arrow {
	font-size: 36rpx;
	font-weight: 300;
	color: #999;
}

.modal-dark .edit-date-arrow {
	color: #8e8e93;
}

/* ====== 编辑保存按钮 ====== */
.edit-submit {
	display: flex;
	align-items: center;
	justify-content: center;
	height: 80rpx;
	margin-top: 20rpx;
	border-radius: 40rpx;
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
	font-size: 28rpx;
	font-weight: 600;
	box-shadow: 0 10rpx 20rpx var(--theme-ring);
}

.edit-submit:active {
	opacity: 0.85;
}

/* ====== 输入行 ====== */
.add-bar {
	display: flex;
	align-items: center;
}

.add-input {
	flex: 1;
	height: 76rpx;
	border: 1px solid var(--theme-ring);
	border-radius: 40rpx;
	padding: 0 28rpx;
	font-size: 26rpx;
	background: #f8f8f8;
	color: #1a1a1a;
}

.modal-dark .add-input {
	background: #2c2c2e;
	border-color: var(--theme-soft-bg-dark);
	color: #e5e5e7;
}

.add-btn {
	flex-shrink: 0;
	width: 80rpx;
	height: 80rpx;
	border-radius: 50%;
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
	font-size: 40rpx;
	font-weight: 300;
	line-height: 80rpx;
	text-align: center;
	margin-left: 14rpx;
	box-shadow: 0 10rpx 20rpx var(--theme-ring);
}

.add-btn:active {
	opacity: 0.7;
}

.modal-dark .add-btn {
	background: linear-gradient(135deg, var(--theme-primary), var(--theme-secondary));
	color: #fff;
}
</style>
