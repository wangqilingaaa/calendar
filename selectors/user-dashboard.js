/**
 * 「我的」页选择器（纯函数）。
 *
 * - buildUserHeroStats：本月记录数 / 本月事件数 / 连续记录天数；
 * - buildBindingSummary：由绑定列表派生 Hero 文案、绑定行文案与待处理申请数。
 */
import { formatDateKey } from "@/utils/date.js";

/**
 * 本月概览与连续天数。
 * 连续天数：从今天往前数；今天还没记录时从昨天起算，
 * 仅基于传入的当月数据（跨月部分不计算，与原口径一致）。
 */
export function buildUserHeroStats(monthData = {}, now = new Date()) {
	const map = monthData || {};
	const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
	let monthDays = 0;
	let monthEvents = 0;
	Object.keys(map).forEach((key) => {
		// 只统计当前自然月，避免调用方传入跨月数据时把上月计入本月
		if (!String(key).startsWith(monthPrefix)) return;
		const events = (map[key] && map[key].events) || [];
		if (!events.length) return;
		monthDays += 1;
		monthEvents += events.length;
	});

	const hasRecord = (offset) => {
		const day = new Date(
			now.getFullYear(),
			now.getMonth(),
			now.getDate() - offset,
		);
		if (day.getMonth() !== now.getMonth()) return false;
		const bucket = map[formatDateKey(day)];
		return !!(bucket && bucket.events && bucket.events.length);
	};

	let streak = 0;
	const startOffset = hasRecord(0) ? 0 : 1;
	for (let offset = startOffset; offset < 31; offset += 1) {
		if (!hasRecord(offset)) break;
		streak += 1;
	}

	return { monthDays, monthEvents, streak };
}

/** 绑定记录里的对方展示名 */
export function partnerDisplayName(binding) {
	if (!binding) return "";
	if (binding.partner_user) {
		return (
			binding.partner_user.identity_tag ||
			binding.partner_user.username ||
			"用户" + binding.partner_user_id
		);
	}
	return "用户" + (binding.partner_user_id || "?");
}

/** 由绑定列表派生摘要（Hero 文案 / 列表行文案 / 待处理申请数） */
export function buildBindingSummary(bindings = []) {
	const list = Array.isArray(bindings) ? bindings : [];
	const activeBindings = list.filter((item) => item.status === "active");
	const pendingIncomingCount = list.filter(
		(item) => item.status === "pending" && item.role === "receiver",
	).length;
	const partnerNames = activeBindings.map(partnerDisplayName);

	const bindingText = partnerNames.length
		? `已和 ${partnerNames.join("、")} 绑定`
		: pendingIncomingCount
			? `${pendingIncomingCount} 条申请待处理`
			: "未绑定伴侣";

	const bindingRowText = partnerNames.length
		? `已绑定 ${partnerNames.join("、")}`
		: pendingIncomingCount
			? `${pendingIncomingCount} 条待处理`
			: "未绑定";

	return {
		activeBindings,
		pendingIncomingCount,
		partnerNames,
		bindingText,
		bindingRowText,
	};
}
