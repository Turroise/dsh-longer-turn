# 更新日志

本文件记录 `dsh-longer-turn`（原名 `dsh-turn-resident`）的重要变更。版本号沿用 v0.0.1 / v0.0.2
建立的 `0.0.x` 版本线。

## [0.0.3] — 2026-12-16（已发布）

本版本延续 v0.0.2 版本线。此前的 `v1.0.0` tag 与 GitHub release 属于未经授权的版本跳跃，均已撤回
（GitHub release 与 tag 已删除；提交 `85c02cf` 保留在历史中），并由 `0.0.3` 取代（见下方 [1.0.0]）。

### 新增

- **带状态与总耗时的外层任务容器**：每个符合条件的 turn 有可点击的头部，显示真实状态（运行中/
  等待中/已完成/失败/已停止）与总耗时（例如 `已完成，用时 5 分 10 秒`，随界面语言本地化）。
  只有持久化的 `turn/end` 原因为 `completed`（常驻轮次还需具备合格最终报告）时才显示已完成；
  耗时来自 `turn/start` 与 `turn/end` 事件时间，活动期间持续更新，不使用 final-report 时间戳；
  外层过程收起时头部仍可见。
- **累计统计与每轮统计**：执行记录顶部显示任务累计统计，每个内部轮次底部显示本轮独立统计，口径
  统一且来自真实 session/ledger 记录：`rounds`（内部轮次数）、`thinking`（含思维链的响应记录
  数）、`output`（含可见文本的响应记录数）、`tool`（响应记录上的工具调用块数，不重复计入工具
  结果）、`record`（产生内容的响应记录数，每 step 一条，含最终报告步骤）。每条记录只归属一个
  内部轮次，外层累计等于各轮之和；不做估算，也不把 token 计入这些计数。
- **会话级插件开关**：输入框下方右对齐、文案为 `长任务模式`（英文 `Longer turn`）的开关按会话
  独立开启/关闭本插件呈现与任务处理，不改变全局插件安装、启用或配置。关闭时页面回退为原生
  DSH 渲染，开关保持可见可点；重新开启恢复插件渲染并依据保留的会话记录重建历史 turn。设置持久化为 session log 的插件记录
  `plugin:turn-resident/setting`（`{v: 1, enabled, time, source}`），同一会话最后一条生效；
  会话之间互不影响；新会话以及没有 setting 记录的旧会话默认**开启**。刷新、切换会话与宿主重启
  后重放 setting，历史会话记录保留。Host 提供 `turnResident/setEnabled` 与
  `turnResident/state`；`turn_resident_status` 包含 `enabled`。不新增模型工具或 slash 命令。
- **内部轮次有界滚动**：每个内部轮次的原生过程内容有 `min(400px, 50vh)` 的最大高度上限、
  独立纵向滚动条（`overflow-y: auto`）、清晰边界与上下线性渐变遮罩，不再让页面无限纵向增长；
  不设第二层外层滚动；滚动区内保留原生思考/工具折叠与交互。

### 变更

- **DSH 基线升级并钉住 0.3.0-rc.3**：固定基线现为 DSH 0.3.0-rc.3（`@deepseek-ai/dsh-agent-loop` 与
  `@deepseek-ai/dsh-client-ui-chat` 0.3.0-rc.3）。官方 agent-loop 与 ui-chat 代码在 0.3.0-rc.2 与
  0.3.0-rc.3 之间逐字节一致（仅版本元数据/README 变化）。已同步更新 kernel 路径
  （`agent-loop-0.3.0-rc.3*`）、UI patch 名（`ui-chat-0.3.0-rc.3.patch`）、安装 pins、
  workspace-changes 依赖版本与 manifest pins；插件版本保持 0.0.3。
- **轮次折叠保留可见输出**：折叠内部轮次只折叠该轮的思考、工具调用与过程记录；该轮可见的
  assistant 输出文本与页脚统计保持可见。只有外层容器折叠才隐藏全部过程；最终报告、人工消息与
  错误/降级提示始终在外层之外可见。
- **任务容器呈现对齐官方 UI 与 `dsh-claude-style` 约定**：外层容器、状态/耗时文案、
  process-summary 分类与有界滚动参考 DSH 官方 turn 过程视图与 `dsh-claude-style` 0.23.3 的
  视觉语言；安装主题时使用其公开 CSS 自定义属性，否则回退宿主令牌。
- **去除多余竖线**：移除用户提示词左侧的装饰竖线，以及过程收起后的状态行与最终报告之间的竖线。
- **bundle 分发与 Plugins 可见性**（先在误编号的 1.0.0 中准备）：项目以真实 DSH bundle 包
  `plugin-package/dsh-longer-turn/` 分发，在 **Plugins → Installed plugins** 中显示为
  **长任务常驻 (dsh-longer-turn)** 并带四个组件行，可通过 bundle 与行开关管理。
- **增量 `--upgrade`**（同一批工作）：升级先备份**当前** profile，只移除安装器生成的 patch 块，
  保留其余 profile 依赖、bundle 选择与配置；`rollback.sh` 恢复升级前 profile，并在适用时保留旧
  `turn-resident` root 供第二次显式回滚。
- **内部轮次与轮次计数**（同一批工作）：内部轮次按触发来源分组，嵌套保留原生步骤分组；外层控件
  在多于 1 轮时显示轮次计数（`过程 · N 轮` / `过程已收起 · N 轮`）。

### 修复

- **会话级开关不再遮挡主题底部统计行**：开关改为输入框 dock 正常流（`flex-wrap` + 整行右对齐），
  不再使用 absolute 定位，因此在 1440/1280/窄屏下不会覆盖 `dsh-claude-style` 0.23.3 的底部统计行。
  已由 UI 套件覆盖（102/102）。
- **dsh-Go 移动端最终报告外露（两步式最终报告）**：`turn_resident_finish` 后，模型先调用
  `turn_resident_report_submit` 提交 `coveredSteps`/`unresolved`（不含报告正文），随后下一个
  assistant 响应必须以纯文本、无任何工具调用写出完整可见最终报告；Host 校验覆盖（台账排除两个
  报告尝试步骤）并在该纯文本停止边界封口。这修复 dsh-Go 把最终报告折进过程中的问题：普通模型
  没有 provider `final_answer` 签名时，dsh-Go 只在最后一条含正文 assistant 消息后没有任何工具/
  助手行时才按位置认定最终回答，而旧的同一步报告+submit 会在报告后留下工具行。现在同一步
  报告+submit 会被拒绝并退回修订。这是插件侧行为兼容修复：不修改 dsh-Go（AGPL-3.0），也不拷贝
  其代码；DSH Web 不受影响。
- `watch_*` 工具结果使用 JSON 安全序列化（省略 undefined/函数、非有限数字与数组空洞为 `null`、
  `-0` 为 `0`、大整数为字符串）；`turn_resident_*` 输出同样防御非 JSON 值。
- 重建后的 `ui-chat` 保留官方 stylesheet 身份与压缩 CSS 序列化，`dsh-claude-style` 0.23.3 在
  Chat 页面能识别 `ChatView.module.css` 并正常改写规则，无控制台报错。

### 已知限制

- 锁定 DSH `0.3.0-rc.3`；DSH 升级后需重新生成内核/UI 补丁并复验。
- parked 是进程内状态；宿主重启后以带可见降级说明的新 turn 恢复。
- 启用 `dsh-claude-style` 0.23.3 时，在 **Plugins** 页面开/关 bundle 会触发主题 `pageerror`
  （`sodium: …ChatView.module.css no longer carry the rules the table rewrites`）。这是主题
  Sodium head observer 在 ui-chat stylesheet 节点被替换时的 stale-sheet 检查问题，仅用官方
  ui-chat stylesheet 也能复现；Chat 页面加载无报错、bundle 开关正常。修复应在主题刷新守卫中，
  不在本项目。
- `turn-resident-ui-chat` 组件行在 Plugins 详情页会显示本机文件路径形式的模块说明符；这是客户端
  模块包身份解析所需，仅影响展示。
- dsh-Go 最终报告外露依赖两步式最终报告（先提交覆盖，再以下一个纯文本、无工具调用的 assistant
  响应写报告）。同一步报告+submit 不提供 dsh-Go 可用的回退；旧布局的历史 turn 不改写，dsh-Go
  仍可能折叠其报告文本（DSH Web 仍依据 final-report 记录显示）。

## [1.0.0] — 2026-12-15（已撤回；误编号）

- 将项目从 `dsh-turn-resident` 更名为 `dsh-longer-turn`，首次以真实 bundle 包分发并在 Plugins
  页面可见；加入运行/等待外层折叠、带轮次计数的内部轮次、就地安全 `--upgrade`、可移植安装脚本与
  watcher 无损 JSON。
- **该版本号是从 v0.0.2 未经授权的跳跃，已撤回。** 其功能内容并入 `0.0.3`；GitHub release 与 tag
  已删除，提交历史（含 `85c02cf`）保留。

## [0.0.2] — 2026-12-15

- profile 安装以 `turn-resident-ui-chat` 挂载重建 UI，并从它与上游 `ui-chat` 解析 Chat 设置。
- 常驻/扩展普通折叠内继续保留原生步骤分组；`residentProcess` 默认 `extended`。
- 可选 sentinel 兼容补丁以上游 `dsh-sentinel#23` 提交。

## [0.0.1] — 2026-12-15

- 初始版本：常驻单轮内核覆盖、`turn-resident` 与 `turn-watcher` Host 插件、带两级过程折叠的重建
  `ui-chat`、sentinel 兼容与隔离验证。
