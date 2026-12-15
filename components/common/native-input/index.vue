<template>
	<!-- #ifdef H5 -->
	<!-- Web：真实 DOM input，密码管理器填充 / autocomplete / 回车提交才正常 -->
	<h5-input :model-value="modelValue" :type="type" :name="name" :autocomplete="autocomplete"
		:placeholder="placeholder" :maxlength="maxlength" :has-suffix="hasSuffix" :error="error"
		@update:model-value="emit('update:modelValue', $event)" @confirm="emit('confirm', $event)" />
	<!-- #endif -->

	<!-- #ifndef H5 -->
	<!-- App / 小程序：逻辑层没有 DOM，只能用 uni 的 input 组件 -->
	<input v-model="inner" class="ni-input"
		:class="{ 'ni-input--suffix': hasSuffix, 'ni-input--error': error }" :type="type"
		:placeholder="placeholder" :maxlength="maxlength" confirm-type="done"
		@confirm="emit('confirm', $event)" />
	<!-- #endif -->
</template>

<script setup>
import { computed } from "vue";
// #ifdef H5
import H5Input from "./h5.vue";
// #endif

/**
 * 输入框（登录页专用）
 *
 * 两套实现，按平台切换，对外 props / 事件完全一致：
 *   - H5：原生 <input>（见 h5.vue），为了密码管理器与 autocomplete
 *   - App / 小程序：uni 的 <input> 组件
 *
 * 【踩过的坑】不要图省事在 App 上也用 h("input") 手写 onInput：
 * app-vue 的页面逻辑跑在独立 JS 运行时，事件被 uni 包成 `{ detail: { value } }`，
 * 按 `e.target.value` 取值只会拿到 undefined，v-model 永远是空，
 * 表现为「能打字，但登录/注册一直提示请输入用户名」。
 * 这里改用 v-model 走 uni 自己的 vModelText 指令，不猜事件结构。
 */
const props = defineProps({
	modelValue: { type: String, default: "" },
	// text | password
	type: { type: String, default: "text" },
	// 原生 autocomplete：username / current-password / new-password ...（仅 H5 生效）
	autocomplete: { type: String, default: "off" },
	name: { type: String, default: "" },
	placeholder: { type: String, default: "" },
	maxlength: { type: [Number, String], default: 140 },
	// 右侧有按钮（眼睛）时留出内边距
	hasSuffix: { type: Boolean, default: false },
	error: { type: Boolean, default: false },
});

const emit = defineEmits(["update:modelValue", "confirm"]);

/** 非 H5 分支的 v-model 中转：读写都转给父组件的 modelValue */
const inner = computed({
	get: () => props.modelValue,
	set: (v) => emit("update:modelValue", v),
});
</script>

<style lang="scss" scoped>
/* 样式只写一份：H5 分支的原生 input 是 h5.vue 的根节点，
 * Vue 会把父组件的 scope id 打到子组件根节点上，所以这里的 .ni-input 对两个分支都生效。
 * 颜色全部走父页面传下来的 --lg-* 变量，深色模式不需要额外处理。 */
.ni-input {
	width: 100%;
	height: 50px;
	padding: 0 16px;
	box-sizing: border-box;
	font-size: 15px;
	font-family: inherit;
	color: var(--lg-text);
	background: var(--lg-field-bg);
	border: 1.5px solid var(--lg-field-border);
	border-radius: 14px;
	outline: none;
	transition:
		border-color 0.18s,
		background 0.18s,
		box-shadow 0.18s;
}

.ni-input::placeholder {
	color: var(--lg-text-3);
}

.ni-input:focus {
	background: var(--lg-bg);
	border-color: var(--lg-focus);
	box-shadow: 0 0 0 4px var(--lg-ring);
}

.ni-input--suffix {
	padding-right: 46px;
}

.ni-input--error {
	border-color: var(--lg-danger);
	background: var(--lg-bg);
}

.ni-input--error:focus {
	box-shadow: 0 0 0 4px var(--lg-danger-ring);
}
</style>
