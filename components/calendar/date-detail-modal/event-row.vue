<template>
	<view class="event-item">
		<view class="ev-left">
			<app-icon :name="item.ev.type" :size="36" :color="typeColor(item.ev.type)" />
			<view class="ev-info">
				<text class="ev-title">{{ item.title }}</text>
				<text v-if="item.metrics" class="ev-exercise-tag">{{ item.metrics }}</text>
				<text v-if="item.note" class="ev-note">{{ item.note }}</text>
				<view class="ev-meta">
					<text class="ev-type">{{ typeName(item.ev.type) }}</text>
					<text v-if="item.kindLabel" class="ev-kind-tag">{{ item.kindLabel }}</text>
					<view class="ev-person-tag" :style="{
						backgroundColor: personColor(item.ev.person) + '18',
						color: personColor(item.ev.person),
					}">
						{{ personName(item.ev.person) }}
					</view>
				</view>
				<text v-if="item.ev.createdAt" class="ev-time">{{
					formatTime(item.ev.createdAt)
				}}</text>
			</view>
		</view>
		<view class="ev-right">
			<template v-if="countableType(item.ev.type) && item.ev.count > 0">
				<view class="count-ctrl">
					<text class="count-btn" @tap.stop="$emit('dec', item.ev)">-</text>
					<text class="count-num">{{ item.ev.count }}</text>
					<text class="count-btn" @tap.stop="$emit('inc', item.ev)">+</text>
				</view>
			</template>
			<view class="ev-edit" @tap.stop="$emit('edit', item.ev)">
				<app-icon name="edit" :size="32" :color="dark ? '#8e8e93' : '#999'" />
			</view>
			<text class="del-btn" @tap.stop="$emit('remove', item.ev)">x</text>
		</view>
	</view>
</template>

<script setup>
import { EVENT_TYPES } from "@/constants/event-types.js";
import { findPersonById, normalizePersonId } from "@/utils/person-id.js";
import { formatTime } from "@/utils/date.js";
import AppIcon from "@/components/common/app-icon/index.vue";

const props = defineProps({
	item: { type: Object, required: true },
	persons: { type: Array, default: () => [] },
	dark: { type: Boolean, default: false },
});

defineEmits(["inc", "dec", "edit", "remove"]);

function findType(typeId) {
	return EVENT_TYPES.find((item) => item.id === typeId) || null;
}

function typeColor(typeId) {
	const type = findType(typeId);
	return type ? type.color : "#8E8E93";
}

function typeName(typeId) {
	const type = findType(typeId);
	return type ? type.name : "自定义";
}

function countableType(typeId) {
	const type = findType(typeId);
	return type ? type.countable : false;
}

function findPersonConfig(personKey) {
	const personId = normalizePersonId(personKey, props.persons);
	return findPersonById(personId, props.persons);
}

function personDisplayText(person) {
	if (!person) return "共同";
	return person.identity_tag || person.name || "共同";
}

function personColor(personKey) {
	const person = findPersonConfig(personKey);
	return person ? person.color : "#9B59B6";
}

function personName(personKey) {
	return personDisplayText(findPersonConfig(personKey));
}
</script>

<style lang="scss" scoped>
.event-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 24rpx;
	background: #f8f8f8;
	border-radius: 16rpx;
	margin-bottom: 10rpx;
}

.event-item:last-child {
	margin-bottom: 0;
}

.modal-dark .event-item {
	background: #2c2c2e;
}

.ev-left {
	display: flex;
	align-items: center;
	flex: 1;
	overflow: hidden;
}

.ev-info {
	overflow: hidden;
	margin-left: 16rpx;
}

.ev-title {
	font-size: 28rpx;
	font-weight: 500;
	color: #1a1a1a;
	display: block;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.modal-dark .ev-title {
	color: #e5e5e7;
}

.ev-exercise-tag {
	display: inline-block;
	margin-top: 6rpx;
	padding: 2rpx 12rpx;
	border-radius: 8rpx;
	font-size: 20rpx;
	font-weight: 600;
	color: #388e3c;
	background: rgba(76, 175, 80, 0.12);
}

.modal-dark .ev-exercise-tag {
	color: #81c784;
	background: rgba(76, 175, 80, 0.22);
}

.ev-note {
	display: block;
	margin-top: 4rpx;
	font-size: 22rpx;
	color: #666;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.modal-dark .ev-note {
	color: #a1a1a6;
}

.ev-meta {
	display: flex;
	align-items: center;
	margin-top: 4rpx;
}

.ev-type {
	font-size: 22rpx;
	color: #999;
	margin-right: 8rpx;
}

.modal-dark .ev-type {
	color: #8e8e93;
}

.ev-kind-tag {
	font-size: 20rpx;
	padding: 2rpx 10rpx;
	margin-right: 8rpx;
	border-radius: 8rpx;
	font-weight: 600;
	color: #388e3c;
	background: rgba(76, 175, 80, 0.12);
}

.modal-dark .ev-kind-tag {
	color: #81c784;
	background: rgba(76, 175, 80, 0.22);
}

.ev-person-tag {
	font-size: 20rpx;
	padding: 2rpx 12rpx;
	border-radius: 20rpx;
	font-weight: 500;
}

.ev-time {
	font-size: 20rpx;
	color: #bbb;
	display: block;
	margin-top: 4rpx;
}

.modal-dark .ev-time {
	color: #636366;
}

/* ====== 事件右侧 ====== */
.ev-right {
	display: flex;
	align-items: center;
	flex-shrink: 0;
}

.count-ctrl {
	display: flex;
	align-items: center;
	background: #fff;
	border-radius: 20rpx;
	padding: 4rpx 10rpx;
	border: 1rpx solid #eee;
	margin-right: 14rpx;
}

.modal-dark .count-ctrl {
	background: #3a3a3c;
	border-color: #48484a;
}

.count-btn {
	width: 40rpx;
	height: 40rpx;
	line-height: 40rpx;
	text-align: center;
	font-size: 28rpx;
	font-weight: 500;
	color: #1a1a1a;
}

.modal-dark .count-btn {
	color: #e5e5e7;
}

.count-num {
	font-size: 28rpx;
	font-weight: 700;
	color: #1a1a1a;
	min-width: 36rpx;
	text-align: center;
	margin: 0 4rpx;
}

.modal-dark .count-num {
	color: #e5e5e7;
}

.ev-edit {
	padding: 4rpx 10rpx;
	margin-right: 4rpx;
}

.del-btn {
	font-size: 32rpx;
	color: #ccc;
	padding: 4rpx;
	font-weight: 300;
}
</style>
