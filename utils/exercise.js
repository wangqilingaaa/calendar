/**
 * 运动记录文本解析与格式化。
 *
 * 手动健身房表单写入固定格式「动作 · N组×M次 · Xkg · 备注」，
 * AI 智能添加返回的备注格式不固定（分隔符、顺序、单位都可能不同），
 * 这里统一容错解析，供事件展示、编辑回填和 AI 入库前规范化复用。
 */

const FULL_WIDTH_OFFSET = 0xfee0;

// 兼容「4组×10次」「4组，每组10次」「4组 10次」以及健身房常用的「4x10」简写
const SETS_REPS_PATTERNS = [
	/(\d+)\s*组[\s·,，、:：]*(?:每组[\s·,，、:：]*)?[×xX*✕]?[\s·,，、:：]*(\d+)\s*次/,
	/(\d+)\s*[×xX*✕]\s*(\d+)\s*次?/,
];

const WEIGHT_UNIT_PATTERN = /(\d+(?:\.\d+)?)\s*(?:kg|公斤|千克)/i;
const WEIGHT_LABEL_PATTERN =
	/重量\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(?:kg|公斤|千克)?/i;
const SEGMENT_SPLIT_PATTERN = /[\s·,，、;；:：/|]+/;

function normalizeText(raw) {
	return String(raw || "")
		.replace(/[\uff01-\uff5e]/g, (ch) =>
			String.fromCharCode(ch.charCodeAt(0) - FULL_WIDTH_OFFSET),
		)
		.replace(/\u3000/g, " ")
		.replace(/[\r\n]+/g, " ")
		.trim();
}

function matchRange(match) {
	return { start: match.index, end: match.index + match[0].length };
}

function stripRanges(text, ranges) {
	if (!ranges.length) return text;
	let result = "";
	let cursor = 0;
	[...ranges]
		.sort((a, b) => a.start - b.start)
		.forEach(({ start, end }) => {
			if (start < cursor) return;
			result += text.slice(cursor, start);
			cursor = end;
		});
	return result + text.slice(cursor);
}

/**
 * 解析运动备注。
 * @returns {null | {action: string, sets: string, reps: string, weight: string, note: string, hasMetrics: boolean}}
 * 识别不到组次和重量时，整段文本作为 action 返回（兼容历史自由文本）。
 */
export function parseExerciseTitle(rawTitle) {
	const text = normalizeText(rawTitle);
	// 标题只是事件类型名时说明原记录没有备注
	if (!text || text === "运动") return null;

	const ranges = [];
	let weight = "";

	const weightMatch =
		text.match(WEIGHT_UNIT_PATTERN) || text.match(WEIGHT_LABEL_PATTERN);
	if (weightMatch) {
		weight = weightMatch[1];
		ranges.push(matchRange(weightMatch));
	}

	let sets = "";
	let reps = "";
	let setsRepsMatch = null;
	for (const pattern of SETS_REPS_PATTERNS) {
		setsRepsMatch = text.match(pattern);
		if (setsRepsMatch) break;
	}
	if (setsRepsMatch) {
		sets = setsRepsMatch[1];
		reps = setsRepsMatch[2];
		ranges.push(matchRange(setsRepsMatch));
	} else {
		// 「4组，10次」这类拆开写的形式
		const setsMatch = text.match(/(\d+)\s*组/);
		const repsMatch = text.match(/(\d+)\s*次/);
		if (setsMatch && repsMatch) {
			sets = setsMatch[1];
			reps = repsMatch[1];
			ranges.push(matchRange(setsMatch), matchRange(repsMatch));
		}
	}

	const hasMetrics = Boolean(sets && reps);
	if (!hasMetrics && !weight) {
		return {
			action: text,
			sets: "",
			reps: "",
			weight: "",
			note: "",
			hasMetrics: false,
		};
	}

	const segments = stripRanges(text, ranges)
		.split(SEGMENT_SPLIT_PATTERN)
		.map((segment) => segment.trim())
		.filter((segment) => segment && segment !== "运动");

	return {
		action: segments[0] || "",
		sets: hasMetrics ? sets : "",
		reps: hasMetrics ? reps : "",
		weight,
		note: segments.slice(1).join(" · "),
		hasMetrics,
	};
}

/** 把解析结果拼回统一格式：动作 · N组×M次 · Xkg · 备注 */
export function formatExerciseTitle({ action, sets, reps, weight, note }) {
	const parts = [];
	if (action) parts.push(action);
	if (sets && reps) parts.push(`${sets}组×${reps}次`);
	if (weight) {
		const numericWeight = Number(weight);
		parts.push(`${Number.isFinite(numericWeight) ? numericWeight : weight}kg`);
	}
	if (note) parts.push(note);
	return parts.join(" · ");
}

/** AI 运动备注入库前规范化；识别不到组次时原样保留，避免破坏自由文本 */
export function normalizeExerciseRemark(rawRemark) {
	const parsed = parseExerciseTitle(rawRemark);
	if (!parsed) return normalizeText(rawRemark);
	if (!parsed.hasMetrics || !parsed.action) return normalizeText(rawRemark);
	return formatExerciseTitle(parsed);
}

/* ============ 结构化组明细（健身记录） ============ */

/** 动作记录类型 → 展示标签 */
export const GYM_TRACKING_LABELS = Object.freeze({
	reps: "次数",
	duration: "计时",
	cardio: "有氧",
});

/** 取记录类型展示标签，未知值按次数处理，与后端默认口径一致 */
export function gymTrackingLabel(trackingType) {
	return GYM_TRACKING_LABELS[trackingType] || GYM_TRACKING_LABELS.reps;
}

/**
 * 从组明细推断记录形态：
 * 带距离 → cardio；带时长 → duration；否则按次数 → reps。
 * 数据层以非空指标自表达形态，这里与后端口径保持一致。
 */
function inferGymSetKind(sets) {
	const list = Array.isArray(sets) ? sets : [];
	if (list.some((item) => Number(item.distance_m) > 0)) return "cardio";
	if (list.some((item) => Number(item.duration_sec) > 0)) return "duration";
	return "reps";
}

/** 训练容量展示：>=1000 显示吨（保留 1 位小数），否则显示整数 kg */
export function formatVolume(value) {
	if (!Number.isFinite(value) || value <= 0) return "0";
	return value >= 1000
		? `${(value / 1000).toFixed(1)}t`
		: `${Math.round(value)}kg`;
}

/** 秒数 → 「45秒 / 90秒 / 2分钟 / 30分钟」，两分钟内用秒更符合计时动作习惯 */
export function formatGymDuration(totalSeconds) {
	const seconds = Math.max(Math.round(Number(totalSeconds) || 0), 0);
	if (seconds === 0) return "";
	if (seconds < 120) return `${seconds}秒`;
	return `${Number((seconds / 60).toFixed(1))}分钟`;
}

/** 米数 → 「400m / 5km / 5.2km」 */
export function formatGymDistance(totalMeters) {
	const meters = Math.max(Math.round(Number(totalMeters) || 0), 0);
	if (meters === 0) return "";
	if (meters < 1000) return `${meters}m`;
	return `${Number((meters / 1000).toFixed(2))}km`;
}

/**
 * 汇总组明细为展示文本，供事件列表、联想「上次记录」复用。
 * 次数组按首组展示「4组×10次 · 60kg」；时长组累加展示总时长；有氧累加时长与距离。
 */
export function summarizeGymSets(sets, trackingType = "") {
	const list = Array.isArray(sets) ? sets : [];
	const kind = trackingType || inferGymSetKind(list);
	if (!list.length) return { kind, count: 0, text: "" };

	if (kind === "cardio") {
		const duration = list.reduce(
			(sum, item) => sum + (Number(item.duration_sec) || 0),
			0,
		);
		const distance = list.reduce(
			(sum, item) => sum + (Number(item.distance_m) || 0),
			0,
		);
		return {
			kind,
			count: list.length,
			text: [
				formatGymDuration(duration),
				formatGymDistance(distance),
			]
				.filter(Boolean)
				.join(" · "),
		};
	}

	const first = list[0] || {};
	const weight = Number(first.weight_kg);
	const weightText = weight > 0 ? `${Number(weight.toFixed(2))}kg` : "";
	const parts =
		kind === "duration"
			? [
					`${list.length}组×${formatGymDuration(first.duration_sec) || "0秒"}`,
					weightText,
				]
			: [`${list.length}组×${Number(first.reps) || 0}次`, weightText];
	return {
		kind,
		count: list.length,
		text: parts.filter(Boolean).join(" · "),
	};
}

/** 组明细规范化后序列化，用于编辑态判断「是否有修改」 */
export function serializeGymSets(sets) {
	const list = Array.isArray(sets) ? sets : [];
	return JSON.stringify(
		list.map((item) => [
			Number(item.reps) || 0,
			Number(item.weight_kg) || 0,
			Number(item.duration_sec) || 0,
			Number(item.distance_m) || 0,
		]),
	);
}
