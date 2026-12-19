# 更新日志

本文件记录 `dsh-longer-turn`（原名 `dsh-turn-resident`）的重要变更。版本号沿用 v0.0.1 / v0.0.2
建立的 `0.0.x` 版本线。

## [0.0.6] — 2026-12-19（已发布）

已发布 v0.0.5.1 之上的 Host brief-report 风格 v2 发布，是**最新公开发布**。**v0.0.5.1 为前一发布**，其
tag/release/commit `1ee7e16` 不重写；v0.0.5 为更早发布（不重写）。UI、kernel、watcher 保持
v0.0.5.1 不变。离线检查与已安装 v0.0.6 构建的真实 3080 验收均已通过。

### 新增

- **动态 round-report 风格系统提示词 section**：`turn-resident:round-report-style`（主标记
  `[turn-resident round-report-style]` + v2 标记 `[turn-resident round-report-style:v2]`，order
  `PLAN_POLICY + 10`）通过 `ctx.inject(['systemPrompt'])` 注册并按步动态求值。它在 auto（ON）、
  manual resident 与 `/long-turn` 强制轮（OFF 会话的强制轮通过 pending forced hint 覆盖第一步）
  中出现，OFF 普通轮不出现。常量文本恰好出现一次且长度稳定（不随步骤增长），不增加用户可见消息/
  tool 结果/会话记录/额外模型调用；模式不变期间仅作为标准 `system/message` admission 出现，
  切 OFF 即撤回。
- **简要但有实质内容的阶段报告**：每个中间/内部轮次的可见回复应是有实质内容的阶段报告——
  几句话或 3–5 条简洁要点，覆盖做了什么、关键结果/发现/决定、重要产出、下一步或阻塞——不是
  一句空泛短句，也不是完整最终方案/计划/交付物。
- **保留工具与富输出**：指引只约束可见正文篇幅，不抑制工具调用；中间轮仍可按需调用工具并产出
  genUI 卡片、表格等富输出，富输出仍属于该内部轮次的产出。
- **最终报告综合全部内部轮次**：结束时的最终报告是完整、自包含的用户报告（完整结果、细节、
  交付物与未决事项），综合所有内部轮次，而非仅重复最后一个中间轮或让用户回看前面轮次。
- **模型遵循的契约**：Host 不会因中间回复过长而结构化拒绝；两步式
  `turn_resident_report_submit` + 纯文本最终报告与 manual resident 的 ledger 覆盖仍是结构化校验
  且保持不变。指引为英文（与现有 Host prompt 一致），按当前模式/turn 全局生效而非按轮次。

### 验证（已发布；离线 + 真实 3080）

- Host core 套件 **564/564 PASS**，含 `round-style-auto`（park/wake 前后 2 次调用、标记恰好一次、
  长度一致、词句标记、user/assistant 无标记、单条 user 消息）、`round-style-off`（原生调用、无标记/
  词句）、`round-style-forced-off`（OFF turn 1 原生；`/long-turn` 强制 turn 2 标记恰好一次且长度
  稳定；来源 user + long-turn-command）与 manual resident（`main.round_style_manual_resident`）；
  report-structure 31/31。
- WebUI 套件 **186/186 PASS**（保持 v0.0.5.1 UI 未变）；watcher **142/142 PASS**。
- 打包检查：Plugins 可见性/开关 **8/8**；联合冒烟 **22/22 shadow + 22/22 profile**；manifest 0 mismatch；公共脱敏 Host payload；`after-turn-upgrade.sh --dry-run` preflight OK。
- **最终构建真实 3080 验收（t106，2026-12-19）：39/39 PASS**，在已安装 v0.0.6 构建上复用既有会话（无新会话；会话目录数不变；30 项经校验 DOM/会话检查 + 9 项安装/运行检查）。system message 含主+v2 标记恰好一次、长度稳定，并含“实质简要/3–5 要点/保留工具+genUI/综合全部内部轮次”词句；标记不泄漏到可见消息。单 turn（`turn/start` seq 140 → `turn/end` seq 195 completed），2 个 job 注册并结算，2 次 tool-job 唤醒均在同 turn（steps 2/3）。2 个 DOM 内部轮次：阶段轮（seq 222）prose 310 字符/3 要点 + ```dsh-ui 2 行状态表，DOM round-block `genuiCount=2`、`outputLen=1755`（genUI 在中间轮使用并保留，非完整最终交付物）；最终轮（seq 238）raw 1179 字符（prose 717）+ 最终表，覆盖 `V006_STAGE1`/`stage1.done` 与 `V006_STAGE2`/`stage2.done`，长于中间轮、非重复、综合措辞、晚于最后一次唤醒、可见。工具 `bash`、`validate_dsh_ui`、`skill(genui)`；无意外工具错误，turn 未 error/aborted，无 console/page errors。首跑（turn 6）仅因 prompt 允许阻塞 `job_output(wait:true)` 而无中间可见文本（产品注入正常）；turn 7 禁止阻塞等待并要求每次通知做阶段汇报后通过。两个 job 几乎同时结算（seq 218/220），故阶段汇报为批量唤醒：2 个内部轮次，而非 3 个。
- **已知限制**：简洁与全部轮次综合由模型遵循（无结构化正文检查）；指引为英文、按当前模式/turn 全局；ON→OFF→ON 历史保留先前 system message 直到压缩；forced-OFF pending-hint arm 边缘；v0.0.5.1 的 UI 已知限制保持（跑马灯单次、column 框 shadow 验证/真实 profile flat、count roll 整计数、初始约 3 帧 transient context 行后收敛）。
- v0.0.5.1 仍为前一发布且不重写；v0.0.6 仅变更 Host prompt 层。

## [0.0.5.1] — 2026-12-19（已发布）

已发布 v0.0.5 之上的 UI 对齐补丁发布。**v0.0.5 为前一发布**，其 tag/release/commit `226dc92` 不重写。Host core
（`ecd3ba4a…`）、kernel 与 watcher 保持 v0.0.5 不变；**不包含** v0.0.6 的 round-report-style prompt
改动（t96/t98）。离线检查与真实 3080 同会话复验均已通过；v0.0.5.1 当时为最新发布（现为前一发布；v0.0.6 为最新）。

### 变更

- **全面对齐 `dsh-claude-style` 主题视觉语言**（已批准 A1–A11/B1–B8/C）：轮次头部采用 14px/500
  纯文字 label-tertiary + tabular 数字（去掉自造 pill/600 加粗）；过程框按主题 `processRows`
  模式自适应（当前验证 profile 为 flat：无框行 + divider；column 模式用主题边框列、inline divider
  与 400px/50vh 上限）；外层状态行采用官方结构（左 label、右 chevron、去掉自造 dot；等待用主题
  awaiting 色，运行用主题 shimmer/sweep）；累计统计降权为主题 stats 脚注并贴近开关
  （`Output` 留在累计统计，不进入轮次 header）；390px 窄屏适配/省略、暗色层次对齐；forced plain
  轮次保留不可点击的静态 header。
- **运行中的内部轮次自动展开**：内部轮次运行中自动展开事件列表，结束后自动折叠，下一个运行轮次
  再次自动展开；已完成轮次默认收起（仍可手动展开）；外层收起仍隐藏全部过程；外层/轮次切换与
  节点身份变化不丢状态。
- **真实 DSH 运行中轮次归属修复（t101）**：真实 DSH 在 step 开始时会注入非 trigger context；
  此前以被排除的 context 作为 group anchor，导致整个运行中轮次泄漏到原生 `[data-step-process]`
  组。现在节点级排除仅针对 `entry.kind === 'node'`，group 归属由真实过程内容决定；round-events
  模式下过滤非 trigger context 成员，空组不渲染；运行中事件留在 round block 内，完成态自动折叠
  保持不变。新增 `suite-live-context-group`（5 项）；UI **186/186**。
- **轮次头部跑马灯与右侧 meta 对齐**：来源/触发文本单行溢出时静止显示省略号；鼠标悬停或键盘
  focus 取消省略号并平滑向左滚动展示隐藏后半段，移出恢复；仅溢出时触发，尊重
  `prefers-reduced-motion`。来源区 `flex: min-width: 0` 截断，右侧 meta 列（时间/状态/时长）
  固定列宽对齐，长来源不再推挤右侧，窄屏不破。
- **移除事件间细线并统一事件行宽度**：去掉 flat/column 两处相邻 thinking/tool/context 行之间的
  `.5px` 分隔线；所有事件行（含嵌套原生 group 内行）使用相同全宽 box-sizing/padding/margin，并加
  DOM 宽度断言。
- **动效与主题对齐**：120ms 反馈、3s title-shine sweep、1.2s waiting breathe、0.16s count roll、
  运行 sweep/shimmer、展开/折叠、hover/focus、glyph/pulse、fade mask 均对齐主题 timing/keyframes
  并尊重 reduced-motion；用 computed styles/keyframes 断言；已获认可的展开/折叠动效保持不变。
- **仅 UI 补丁**：Host core 保持 v0.0.5 的 `ecd3ba4a…`，kernel/watcher 未变；不包含
  round-report-style prompt（属于 v0.0.6）。

### 验证（已发布；离线 + 真实 3080）

- WebUI 套件在 DSH 0.3.0-rc.4 上 **186/186 PASS**（真实 profile 未改动），覆盖视觉对齐、运行中轮次自动展开、头部跑马灯/右侧 meta 对齐、移除事件间细线、事件行等宽、动效/keyframes 断言与真实 DSH context-group 归属（`suite-live-context-group`）。
- Host 套件 **550/550 PASS**（保持 v0.0.5 Host 未变）；watcher **142/142 PASS**。
- 打包检查：Plugins 可见性/开关 **8/8**；联合冒烟 **22/22 shadow + 22/22 profile**；manifest 0 mismatch；公共脱敏 UI 重建；`after-turn-upgrade.sh --dry-run` preflight OK。
- **真实 3080 同会话复验（t103）：27/27 PASS**（已安装 v0.0.5.1、复用现有会话、未新建会话）：运行中轮次 header open/aria true；`[data-resident-round-events-content]` 可见并含 2 条 tool 行 + context 行，outsideCount=0，无可见原生 step-process 泄漏；稳态采样 5/5 干净；完成后轮次自动折叠且行仍挂载；border-top=0；等宽（742.39 px，x=339.61）；无横向溢出；header/meta/duration/final 完整；无 resident console/page 错误。首次 live smoke（t100）19/21，暴露运行中轮次原生泄漏；t101 修复 live-context 分组归属。
- v0.0.5 为更早发布，不重写；v0.0.5.1 当时为最新发布（现为前一发布；v0.0.6 为最新）。v0.0.5.1 不包含 v0.0.6 的 round-report-style prompt 改动（t96/t98）。
- 已知限制：A10 count roll 为整计数滚动（非逐位）；跑马灯单次滚动；column 模式过程框在 shadow 下验证（真实 profile 使用 `processRows=flat`）；轻微瞬时——turn 开始约前 3 帧，2 条 context 行可能短暂出现在 round events 外 / 1 个原生 wrapper 中，随后收敛（稳态 5/5 干净）。

## [0.0.5] — 2026-12-19（已发布）

本发布接续已发布的 v0.0.3，位于 `0.0.x` 版本线，是**最新发布**（v0.0.3 为前一发布）；中间的 v0.0.4 候选从未发布，已并入 v0.0.5。离线检查与已安装 v0.0.5 构建的真实 3080 验收均已通过；唯一已知限制（all-gone live 路径由 headless 测试覆盖，而非新的现场用例）记录在验证部分。

### 新增

- **`/long-turn` slash 命令**：`/long-turn <task>` 或 `/long-turn`（armed 下一条消息）通过按 turn 持久化的 force 记录显式启用该轮长轮次，auto 模式与 UI 都识别该记录；UI 开关关闭时也生效（仅该强制轮使用长轮次呈现），幂等、不改变持久开关、不跨会话。Host 通过 `ctx.commands.register` 注册，handler 不把命令行发给模型。
- **长轮次生命周期：wait/finish 意图、owned holds、all-gone 唤醒**：每个停点由模型声明完成/等待/继续的语义意图，Host 保证可唤醒性、所有权与边界。auto 默认只等待本轮拥有且仍 live 的 holds（本轮出现或增长的 job/watcher/probe/sentinel 计数，以及 running 的子代理/AgentTeams 成员），无关既有 hold 忽略。`turn_resident_wait` 显式绑定 live 源、`awaitUser` 或一次性 `timeoutMs` 检查点；未知/已 settled 源或无唤醒路径会被拒绝并返回可执行提示，绝不 park。`turn_resident_finish({detach:true})` 允许 auto/强制轮在仍有 holds 时显式完成，不杀 holds、不改持久开关。park 空唤醒及 all-gone/超时/丢失 holds 会注入同一 turn 的 synthetic 系统步骤（`等待源结束`/`等待超时`/`等待源丢失`）让模型重新评估；连续空唤醒 >3 次 fail-open 并注明原因；不设任意短墙钟上限；restart/resume 丢失 holds 时注入重评步骤。等待状态/原因/绑定源/截止时间经 `turnResident/state`、持久 `plugin:turn-resident/wait` 记录与 waiting UI 暴露；synthetic 触发事件显示可读标签。core **550/550**、UI **160/160** 离线覆盖。

### 变更

- **纯回答的 auto/forced 轮也走长轮次容器**：仅含最终回答的 auto/强制常驻轮现在始终算作过程容器；仅当 `hasProcess !== true` 时隐藏 `resident-process`；`ChatFlow` 为无成员轮次先创建仅标题轮次块再放开关，保持 `rounds → stats → toggle → final` 单一顺序。修复原生 turn-process 泄漏与重复 `Completed` 状态；force 记录顺序无关，新增 `suite-plain-long-turn`（4 项）；UI **160/160**。
- **外层交互行移到最终报告上方**：每个 turn 只有一个外层开关簇，位于所有内部轮次之后、最终报告之前（不再出现在轮次中间）；点击后从最终报告上方向上展开，轮次保持时间顺序；收起时只保留开关行与最终报告。统计 clip 仍在开关簇内。
- **轮次事件默认收起**：每个内部轮次默认显示紧凑单行标题；点击轮次标题才展开有界滚动事件列表；该轮次可见输出报告保持可见。
- **单行简化轮次标题**：标题顺序为 `内部第 N 轮 → 事件指示 → 触发 → HH:MM → 状态 → 时长`（时长在状态之后且不带括号，例如 `内部第 1 轮 … 19:50 完成 4s`）；页脚、重复统计与末尾简报已移除；事件指示仍在标题与触发指令之间。
- **OFF 恢复完整主题原生过程呈现**：关闭后不渲染常驻节点；原生过程组保留主题滚动框与逐事件行（不再聚合成单行），与原生 DSH/`dsh-claude-style` 一致。

- **会话开关改名并内联**：会话级开关文案改为 **长轮次模式**（英文：**Long-turn mode**），移到官方输入框
  底部控制行（`conversation.input.right`）、紧邻模型/状态统计左侧，使用正常 flex 流并预留间距（不再
  absolute 定位）。已在 1440/1280/390 与默认/`dsh-claude-style` 主题下验证零重叠；≤520px 时可见文案收起为
  无障碍标签，开关轨道仍可点。
- **按会话即时 OFF/ON（含历史）**：开关门控按会话（`ChatNodeStore`）隔离，并与持久化
  `plugin:turn-resident/setting` 记录、RPC 状态与 chat 快照同步。关闭后立即移除该会话**所有**轮次（包括已
  渲染历史）的长轮次容器、轮次块、统计行与页脚，无需刷新即恢复原生 DSH / `dsh-claude-style` 呈现；再次
  开启立即恢复。其它会话不受影响；仍以持久化 setting 与 `turnResident/state`、`turnResident/setEnabled`
  RPC 为真源（默认开启）。
- **所有 ON 轮次每事件一行**：长轮次模式 ON 时，所有带过程的轮次——普通单轮、多轮、auto 与常驻——都按逐事件
  轮次显示；不再显示聚合的“执行 N 次思考 / M 次工具”过程头与主题 process summary；每次思考、工具调用与
  记录各占一行原生事件行（默认收起在轮次标题后，展开后逐事件显示），同一 step 的多个思考/工具块也各占一行；OFF 仍保持官方/主题原生呈现。轮次事件指示（thinking/tool/record 计数）位于标题右侧、触发指令
  左侧。每轮全部事件放入一个带滚动条与渐变遮罩的有界滚动框（`[data-resident-round-events]`，
  `max-height: min(360px, 45vh)`）；可见 assistant 输出留在滚动框外（每轮统计页脚已移除）。
- **停止/中断/失败轮次可手动折叠**：外层折叠与自动收起资格解耦；任何带过程的轮次都有可用的外层控制与稳定
  key，aborted/error 结束后轮次开关与单个事件行（`[data-disclosure-row]`）仍可点击。外层与轮次控制均带
  `data-turn-trigger`。无合格报告的停止/失败/auto 轮次没有伪造最终答案：手动折叠时最后一条 assistant
  输出会随过程一起隐藏（产品决定已文档化）。
- **Host auto 长轮次模式**：开关 ON（`enabled=true`，默认）时 Host 选择 auto 长轮次模式，无需显式
  `turn_resident_enable`。每个 `agent/turn-stopping` 边界同步检查 pending holds（无 await、无模型调用）：
  running/stopping 的后台 job、running 子代理后代、活动 watch 与未投递 watcher 事件、sentinel-compat 待处理火
  （`SentinelCompat.pendingFor(sessionId)`，缺失时回退每会话 `pendingBatches`）。有 hold 时现有 kernel patch
  park 并在同一 turn 唤醒；无 hold 则 turn 原生结束（`turn/end completed`）。auto turn 记录
  `resident:true, auto:true`；普通 auto 完成即使无 qualified 报告也显示 Completed、默认收起并外露最后答案。
  `turnResident/state` 增加 `mode:"auto"`、`pendingHolds` 与可选 `turnAuto`；`pendingHolds` 为 2.5s 轮询的
  header 提示（`data-resident-pending-holds`、title；仅展示，事件仍是权威）。手动 `turn_resident_enable`
  升级为严格常驻，`turn_resident_finish` 进入两步式报告协议，OFF 继续 fail-open。
- **Watcher sentinel 待处理查询**：`SentinelCompat.pendingFor(sessionId)` 返回未投递 sentinel 火的只读描述符，
  供 Host auto holds 计入 watcher sidecar 批次；缺失时保留每会话 `pendingBatches` 回退。
- **外层展开/收纳动效与官方/主题对齐**：折叠时统计行（现为无 padding 的 clip wrapper
  `[data-resident-stats="true"]`，内层 `.statsRow`）与所有轮次块在同一动效时钟上一起运动——常驻轮次使用
  主题的 200ms ease-out（`duration-move`），不再有 50ms delay；原生行保留官方动效，reduced motion 仍
  立即生效。外层过程按钮与轮次开关均带 `data-turn-trigger`（主题私有依赖：`dsh-claude-style` 0.23.4 的
  通用折叠处理器用 `[data-turn-process], [data-turn-trigger]` 守卫，因此不会延迟/拦截点击）。最终主题基准（120 行思考 +
  工具，1440×1000）：final-answer 最大单帧位移展开 80.6→35.3px、收纳 52.0→35.4px；正常帧最大
  13.4–13.5%/帧（双主题，与主题原生 step-process 的 13.4–13.6%/帧对齐）；折叠动效窗口 367→183ms；
  最差帧 16.8ms、>20ms 帧 0；TaskDuration 124.3→112.1ms。默认主题正常帧最大 13.4–13.5%、183ms。
  `clickMs` 含 Playwright 派发开销、不是帧指标；原始中位数（展开/收纳）：before-theme 78/40ms、
  after-theme 68/78ms、after-default 58/73ms。

- **AgentTeams 子代理运行期间 auto 长轮次不再提前结束**：被 AgentTeams mailbox admission 过滤为
  空 pre-step decision 的冗余 `subagent-settled` 通知，之前会命中 kernel 的
  `turnEnds && messages.length === 0` break 并写出 `turn/end completed`。现在 kernel 在空 decision
  上重新执行 stop-boundary hold 评估：有 holds 则重新武装常驻并再次 park，`nextTurn`（`followup`）
  输入在同一 turn 的下一步消费，`nextStep` 消息正常 claim；只有无 holds（auto）、合格报告封口或
  OFF fail-open 时才 `turn/end`。新增 headless `auto-subagent-notice` 场景；Host **550/550**。
- **内部轮次时长位置**：时长放在状态之后且不加括号：
  `内部第 N 轮 → 事件指示 → 触发 → HH:MM → 状态 → 时长`（例如
  `内部第 1 轮 思考×2 工具×2 记录×2 用户 19:50 完成 4s`）。
### 修复

- **会话开关延迟轮询竞态**：2.5s 的 `turnResident/state` 轮询仅在初始加载时恢复 `enabled`；初始化后只更新
  `mode`/`pendingHolds`/`turnAuto`，绝不覆盖用户刚提交的开关。权威来源仍是 `setEnabled` 结果与 setting
  事件；初始在途响应有 epoch 守卫，标签页隐藏时暂停轮询。新增 stale-state 回归：延迟轮询不能把刚提交的
  OFF/ON 弹回旧值。
- **flow-motion TDZ 崩溃与快速 toggle**：`residentBatch` 声明前移到样式循环之前，混合 closing+revealing
  批次（200ms reveal 内快速展开后收纳）不再抛
  `ReferenceError: Cannot access 'residentBatch' before initialization`。双主题回归覆盖 70ms 展开中断
  + 4×55ms 快速 toggle（无 page/console 错误、内联样式清理、状态恢复）。

### 基线

- DSH pin 现为 **0.3.0-rc.4**（`agent-loop` 与重建 `ui-chat` 0.3.0-rc.4；官方 rc.4 的 `agent-loop`/`ui-chat` 源码与 lib 与 rc.3 逐字节一致，仅包元数据变化）；可选 `dsh-claude-style` 接受 0.23.2/0.23.3/0.23.4（当前验证环境为 0.23.4）；插件版本为 **0.0.5**。kernel 覆盖路径为 `agent-loop-0.3.0-rc.4*`，UI patch 为 `ui-chat-0.3.0-rc.4.patch`。两步式 dsh-Go 最终报告、外层容器/状态/统计/滚动、auto 模式与 v0.0.3 行为不变。

### 验证（已发布；离线 + 真实 3080）

- WebUI 套件在 DSH 0.3.0-rc.4 上 **160/160 PASS**（真实 profile 未改动），覆盖外层交互行位于最终报告上方、轮次事件默认收起、单行简化轮次标题、OFF 主题原生滚动框/逐事件行、官方 `Switch` 1440/1280/390 双主题布局、`/long-turn` 在开关 OFF/ON 下的按 turn 强制生效、按会话历史 OFF/ON、auto 完成呈现/pendingHolds、外层动效与 stale-poll 回归。
- Host 套件 **550/550 PASS**（含 `/long-turn` 命令场景与 auto holds）；watcher 套件 **142/142 PASS**（含 `resident-gate` auto sentinel 投递与 `SentinelCompat.pendingFor`）。
- 打包检查：Plugins 可见性/开关 **8/8**；联合冒烟 **22/22 shadow + 22/22 profile**（内部与公共树）；manifest 0 mismatch；公共脱敏 UI 重建；离线验证证据保留在开发工作区。
- **最终构建真实 3080 验收（2026-12-18/19）**：watcher-min **123/123**（stamp 2026-12-19T0028）；job **133/133**（stamp 2026-12-19T0045）；`/long-turn` **13/13**（stamp 2026-12-19T1018，OFF+ON）；lifecycle **5/5**（stamp 2026-12-19T1020：await-user、timeout、finish-detach、no-source、unrelated-hold）；1 小时多事件 auto **11/11**（stamp 2026-12-19T1012：10:11:15–11:14:08 CST，3,773s 单 turn，6 次唤醒 = 4 job + 2 sentinel，5 次 adapter 请求，0 次 idle 请求，合格最终报告与 turn 结束）；AgentTeams `--members` turn 114 **7/7** 与最终部署后 captain turn 118 **7/7**（6 次完成通知作为同 turn 内部步骤，结束时 4 个成员均 idle）。
- **已知限制**：实时 lifecycle 运行中 all-gone live 路径为 **NOT_RUN**（现场 harness 缺少 silent-disappear 源）；其语义由 headless core **550/550** 套件与 lifecycle self-test 覆盖；其余 lifecycle 路径均已真机验证。
- v0.0.4 从未发布，旧 12 小时计划已取消；v0.0.3 的真实验收证据保留为历史，不替代 v0.0.5 验证。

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
