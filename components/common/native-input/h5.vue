<script>
import { h } from "vue";

/**
 * H5 专用的原生 <input>（不要直接引用，用同目录的 index.vue）
 *
 * 为什么 H5 要用原生标签：uni-h5 的 Input 组件把 autocomplete 硬限制成
 * "off" / "one-time-code"（见 @dcloudio/uni-h5 的 AUTOCOMPLETES 常量），也没有 name 属性，
 * 浏览器与密码管理器据此拒绝填充账号密码。h("input") 不走组件解析，拿到的是真实 DOM。
 *
 * App 端不能用这套：app-vue 的页面逻辑在独立 JS 运行时里，事件被 uni 包成
 * `{ detail: { value } }`，`e.target.value` 取不到值，v-model 永远拿不到输入。
 * 所以 App 走 index.vue 里的 uni <input> 分支。
 */
export default {
	name: "NativeInputH5",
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
