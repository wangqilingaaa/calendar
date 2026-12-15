<template>
	<view class="block">
		<view class="block-title">
			<text>事件</text>
			<text v-if="!hasEvents" class="muted">— 空</text>
		</view>
		<!-- 身份标签筛选：仅前端过滤当天事件，不发额外请求 -->
		<view v-if="filterPersons.length > 1" class="filter-row">
			<view class="filter-chip" :class="{ active: filter === 'all' }" @tap="$emit('update:filter', 'all')">
				<text>全部</text>
			</view>
			<view v-for="p in filterPersons" :key="p.id" class="filter-chip" :class="{ active: filter === p.id }"
				:style="filter === p.id
					? {
						backgroundColor: p.color + '18',
						borderColor: p.color,
						color: p.color,
					}
					: {}" @tap="$emit('update:filter', p.id)">
				<text>{{ p.label }}</text>
			</view>
		</view>
		<view v-if="views.length" class="event-list">
			<event-row v-for="item in views" :key="item.ev.source + '-' + item.ev.id" :item="item" :persons="persons"
				:dark="dark" @inc="$emit('inc', $event)" @dec="$emit('dec', $event)" @edit="$emit('edit', $event)"
				@remove="$emit('remove', $event)" />
		</view>
		<text v-else-if="hasEvents" class="event-empty">该身份暂无事件</text>
	</view>
</template>

<script setup>
import EventRow from "./event-row.vue";

defineProps({
	views: { type: Array, default: () => [] },
	filterPersons: { type: Array, default: () => [] },
	filter: { type: String, default: "all" },
	hasEvents: { type: Boolean, default: false },
	persons: { type: Array, default: () => [] },
	dark: { type: Boolean, default: false },
});

defineEmits(["update:filter", "inc", "dec", "edit", "remove"]);
</script>

<style lang="scss" scoped>
@import "./section.scss";

.muted {
	font-weight: 400;
	color: #999;
}

.modal-dark .muted {
	color: #8e8e93;
}

/* ====== 身份标签筛选 ====== */
.filter-row {
	display: flex;
	flex-wrap: wrap;
	margin-bottom: 16rpx;
}

.filter-chip {
	display: inline-flex;
	align-items: center;
	padding: 8rpx 24rpx;
	border-radius: 24rpx;
	border: 1rpx solid #eee;
	font-size: 22rpx;
	color: #999;
	margin: 0 12rpx 8rpx 0;
}

.filter-chip.active {
	font-weight: 600;
	color: var(--theme-primary);
	background: var(--theme-soft-bg);
	border-color: var(--theme-ring);
}

.modal-dark .filter-chip {
	border-color: #3a3a3c;
	color: #8e8e93;
}

.modal-dark .filter-chip.active {
	color: var(--theme-primary);
	background: var(--theme-soft-bg-dark);
	border-color: var(--theme-ring);
}

.event-empty {
	display: block;
	font-size: 22rpx;
	color: #999;
	padding: 8rpx 0;
}

.modal-dark .event-empty {
	color: #8e8e93;
}

/* ====== 事件列表 ====== */
.event-list {
	display: flex;
	flex-direction: column;
}
</style>
