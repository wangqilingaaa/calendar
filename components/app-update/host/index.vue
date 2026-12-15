<template>
	<app-update-modal />
</template>

<script setup>
/**
 * App 更新弹窗宿主。
 *
 * 页面模板只需放一行 `<app-update-host />`，并在页面 onShow 调用
 * `syncUpdateHostOnShow()`（打包标记栈顶页面 + 触发节流检查）。
 * 说明：uni-app 的页面 onShow 不会在子组件中触发，所以页面级通知保留为显式一行。
 */
import AppUpdateModal from "@/components/app-update/modal/index.vue";
</script>
