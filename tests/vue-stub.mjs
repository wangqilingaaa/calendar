/**
 * 测试用 Vue 运行时最小桩（仅覆盖被测模块用到的响应式 API）。
 * ref/reactive 不追踪依赖，computed 每次读取重新求值。
 */
export function ref(value) {
	return { value };
}

export function reactive(target) {
	return target;
}

export function computed(getter) {
	return {
		get value() {
			return getter();
		},
	};
}

export function onMounted(fn) {
	if (typeof fn === "function") fn();
}
