/**
 * 「我的」页数据编排组合函数。
 *
 * 负责加载：本月概览统计、身体测量记录、绑定关系与人物配色；
 * 口径计算交给 selectors/user-dashboard.js，身体趋势由 user/body-card 复用 selectors/body-stats.js。
 */
import { ref, computed } from "vue";
import { getBindings } from "@/api/binding.js";
import { queryBodyMetricsByRange } from "@/api/body-metrics.js";
import { getMonthData } from "@/store/calendar.js";
import { buildPersons } from "@/store/persons.js";
import { formatDateKey } from "@/utils/date.js";
import {
	buildBindingSummary,
	buildUserHeroStats,
} from "@/selectors/user-dashboard.js";

export function useUserDashboard() {
	const stats = ref({ monthDays: 0, monthEvents: 0, streak: 0 });
	const bodyRecords = ref([]);
	const bindings = ref([]);
	const colorPersons = ref([]);

	const bindingSummary = computed(() => buildBindingSummary(bindings.value));
	const pendingIncomingCount = computed(
		() => bindingSummary.value.pendingIncomingCount,
	);
	const bindingText = computed(() => bindingSummary.value.bindingText);
	const bindingRowText = computed(() => bindingSummary.value.bindingRowText);

	async function loadStats() {
		const now = new Date();
		const map = await getMonthData(now.getFullYear(), now.getMonth());
		stats.value = buildUserHeroStats(map, now);
	}

	async function loadBody() {
		const end = new Date();
		const start = new Date(
			end.getFullYear(),
			end.getMonth(),
			end.getDate() - 29,
		);
		try {
			const result = await queryBodyMetricsByRange(
				formatDateKey(start),
				formatDateKey(end),
			);
			const list =
				result && Array.isArray(result.records)
					? result.records.slice()
					: [];
			list.sort((a, b) => String(a.date).localeCompare(String(b.date)));
			bodyRecords.value = list;
		} catch (_) {
			bodyRecords.value = [];
		}
	}

	// 复用已拉取的绑定数据构建人物列表，避免为配色再请求一次 /binding
	function refreshColorPersons() {
		colorPersons.value = buildPersons(bindings.value);
	}

	async function loadBindings() {
		try {
			const result = await getBindings();
			bindings.value = Array.isArray(result && result.list)
				? result.list
				: [];
		} catch (_) {
			bindings.value = [];
		}
		refreshColorPersons();
	}

	return {
		stats,
		bodyRecords,
		colorPersons,
		pendingIncomingCount,
		bindingText,
		bindingRowText,
		loadStats,
		loadBody,
		loadBindings,
		refreshColorPersons,
	};
}
