/**
 * 测试用 Node ESM 解析钩子：
 * - 把项目内 `@/` 别名解析到项目根目录（与 uni-app / Vite 配置一致）；
 * - 把 `vue` 映射到最小运行时桩（只覆盖纯选择器/状态模块用到的 API），
 *   使测试无需安装依赖、也不依赖 uni 运行时。
 */
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const vueStubUrl = pathToFileURL(path.join(root, "tests", "vue-stub.mjs")).href;

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === "vue") {
			return nextResolve(vueStubUrl, context);
		}
		if (specifier.startsWith("@/")) {
			const rel = specifier.slice(2);
			const target =
				rel.endsWith(".js") || rel.endsWith(".json")
					? path.join(root, rel)
					: path.join(root, rel + ".js");
			return nextResolve(pathToFileURL(target).href, context);
		}
		return nextResolve(specifier, context);
	},
});
