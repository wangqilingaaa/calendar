# 项目长期笔记（calendar 小程序）

## 产品方向
- 用户（晓杰）在考虑给日历小程序加「每日食谱」功能。
- 产品决策倾向：复用现有 Diary 数据模型（date/person/event/remark）+ 日历网格，做「轻量融合型」，而非新建独立模块。
- 交互模型（已确认 v0.2）：先「周计划」规划这周吃什么，实际吃完再「打卡」。核心 UI 是周餐计划视图（7天×餐次网格 + 打卡圆点），而非月历弹窗。
- 数据扩展建议：Diary 加 meal(早/午/晚/加餐) / dish(菜名) / calorie(热量) / done(是否吃完打卡) 字段；AI 语音需识别餐次与打卡意图。
- 现有 `eat` 事件类型只能计数次数，记不了餐次/菜名/热量，是主要改造点。
- 方案文档见 `每日食谱产品方案.md`（2026-08-03 由产品通产出，已到 v0.2）。

## 实际实现（pages/weekly-meal）与方案差异
- 周餐计划页 `pages/weekly-meal/index.vue` 已落地，但**纯前端本地存储**（`uni.storage`，key=周一日期），未对接 Diary API / 后端。
- 前端实际数据结构比方案精简：dish 仅 `{name, done}`，**未含** calorie/person/tag/date 字段；餐次枚举为 breakfast/lunch/dinner/snack。
- 若后端接 Golang：当前前端「整周一块 JSON」结构不利于查询/统计，建议落库时展开为记录粒度（含 Date/Weekday/Meal/Person/Calorie/Done/时间戳）。详见 2026-08-04 日志的 model 提取。

## 人物体系
- **已改为动态**（2026-08-10）：person-row 不再写死"老公/老婆/共同"，改取当前用户 + 所有 active 绑定用户的 identity_tag。模块 `store/persons.js`。
- person.id 用 user ID（字符串），"共同"固定 id='both'。新日记 person 字段存 user ID。
- 旧 PERSONS（store/calendar.js 硬编码 husband/wife/both）保留作兜底默认值。
- 绑定接口 GET /binding 返回里已含对方 identity_tag。**实际字段**（2026-08-10 确认）：每条记录含 `partner_user`（嵌套对象，含 id/username/identity_tag/gender）+ `partner_user_id` + `role`（requester/responder）+ `status`（active/pending）。

## 用户协作偏好
- 问「做成什么样」类问题时，先看信息架构图 + UI 草图，再细化落地。
- 角色：可切换「产品通」做产品规划/PRD，或技术实现模式做代码。
- **改 UI 前先出静态设计稿，用户同意后再动代码**（weekly-meal / header / 首页日历 / 登录页四次都是这个流程）。
- **视觉偏好：留白优先，不要为了信息量堆元素**。首页日历 v1 塞了概览 chips + 图例 + 计数角标被否，
  v2 砍到「每格只有日期数字 + 人物色点」才通过；统计类信息归统计页，不在首页重复。

## 登录页已不再兼容小程序（2026-12-11）
- 用户明确：登录页按 **Web（H5 + App WebView）** 做，不再考虑小程序。
  这意味着可以用原生 `<input>`（见 `components/native-input`，用渲染函数绕开 uni 的 Input 组件），
  换来密码显隐、autocomplete / 密码管理器填充、回车提交。单位用 px 而非 rpx（要支持宽屏双栏）。
- **`api/request.js` 的 `authGuard` 选项**：登录/注册接口自身用 HTTP 401 表示账号密码错误，
  必须传 `authGuard: false`，否则会被误判成「登录过期」而清 token + 弹过期提示 + reLaunch。
- 「记住我」：勾选写 localStorage（uni 持久化），取消只写 sessionStorage（`utils/session.js`）。
- 微信一键登录已删除（原实现是拿 `uni.login` 的 code 当账号密码调登录接口，只在小程序成立）。

## App 端（app-vue）没有 DOM —— 反复踩的坑（2026-12-11）
- app-vue 的**页面逻辑跑在独立 JS 运行时（service 层）**，没有 `document` / `window`。
  H5 能跑的 DOM 操作在 App 里全都无效，而且不报错、只是静默不生效。
- 已踩两次：
  1. 运行时注入 `@font-face` → App 图标全空（1.3.15）。字体必须写在 CSS 里（`styles/icons.css` Base64）。
  2. `h("input")` 手写输入框 + `e.target.value` 取值 → App 里 v-model 永远是空，登录/注册都点不动（1.3.15~1.3.16）。
     uni 的事件是 `{ detail: { value } }`；且 app-vue 里模板 `<input>` 也编译成原生 `input` 标签，
     但 v-model 走的是 uni 的 `vModelText` 指令，**要跟就用 v-model，别手写 onInput**。
- 结论：登录页输入框统一走 `components/native-input`（H5 原生 DOM / App 与小程序用 uni input + v-model）。

## 图标体系（2026-12-11 定稿：脚本裁子集 + Base64 内联）
- **全站统一 Remix Icon 4.6.0**，`utils/icons.js` 里 27 个语义名 → 图标名，页面只写 `<app-icon name="eat" />`。
- `styles/icons.css`（脚本 `scripts/gen-icon-css.py` 生成）：`@font-face`（Base64，字体仅 3KB）+ 类名 → 码点，整份 6.5KB。
- **不要再改成运行时 CDN 字体**：App（app-vue）的页面逻辑跑在独立 JS 运行时里，**没有 `document`**，
  运行时注入 `@font-face` 在 App 里根本执行不到（1.3.15 就是这么翻车的：H5 正常、App 图标全空）；
  小程序 WXSS 也不支持网络字体。字体必须写在 CSS 里。
- 生成脚本从 CDN 下载官方字体再裁剪，CDN 只是**生成时**的来源，客户端不请求它。
- 新增图标三步：`utils/icons.js` 加映射 → 跑 `python3 scripts/gen-icon-css.py` → 页面用语义名。
- `app-icon` 有 `unit`（默认 rpx，登录页传 px）和 `color="currentColor"`（跟随 CSS 变量）。
- 小程序不再需要配 downloadFile 白名单（已不依赖网络字体）。
