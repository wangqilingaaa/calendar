<script>
import { h } from "vue";

/**
 * 原生 <input> 包装。
 *
 * 为什么不用 uni-app 内置的 <input>：uni-h5 的 Input 组件把 autocomplete 硬限制成
 * "off" / "one-time-code"（见 @dcloudio/uni-h5 的 AUTOCOMPLETES 常量），
 * 浏览器与密码管理器据此拒绝填充账号密码；它也没有 name 属性可填。
 *
 * 登录页已明确不再兼容小程序，所以这里直接用渲染函数产出原生 <input>：
 * 模板里的 <input> 会被编译器改写成 <uni-input>，而 h("input") 不会走组件解析，
 * 在 H5 与 App（webview）下都是真实 DOM 元素。
 *
 * 样式全部走父页面传下来的 --lg-* CSS 变量，深色模式不需要额外处理。
 */
export default {
	name: "NativeInput",
	props: {
		modelValue: { type: String, default: "" },
		// text | password
		type: { type: String, default: "text" },
		// 原生 autocomplete：username / current-password / new-password ...
		autocomplete: { type: String, default: "off" },
		name: { type: String, default: "" },
		placeholder: { type: String, default: "" },
		maxlength: { type: [Number, String], default: 140 },
		// 右侧有按钮（眼睛）时留出内边距
		hasSuffix: { type: Boolean, default: false },
		error: { type: Boolean, default: false },
	},
	emits: ["update:modelValue", "confirm"],
	setup(props, { emit }) {
		return () =>
			h("input", {
				class: [
					"ni-input",
					props.hasSuffix ? "ni-input--suffix" : "",
					props.error ? "ni-input--error" : "",
				],
				value: props.modelValue,
				type: props.type,
				name: props.name,
				autocomplete: props.autocomplete,
				placeholder: props.placeholder,
				maxlength: props.maxlength,
				onInput: (e) => emit("update:modelValue", e.target.value),
				onKeydown: (e) => {
					if (e.key !== "Enter") return;
					e.preventDefault();
					emit("confirm", e);
				},
			});
	},
};
</script>

<style lang="scss" scoped>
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
