[中文](README.zh-CN.md) | [English](README.md)

# DSH Longer Turn（长任务常驻）

**v0.0.6**（2026-12-19 已发布）— 面向 DeepSeek Harness（DSH）的事件驱动常驻单轮与可折叠任务容器呈现。更新日志：[CHANGELOG.zh-CN.md](CHANGELOG.zh-CN.md)。

**版本线：** **v0.0.6** 是最新发布——在已发布 **v0.0.5.1**（前一发布；其 tag/release/commit `1ee7e16` 不重写）之上的 Host-only brief-report 风格功能。v0.0.5.1 是 v0.0.5 之上的 UI 对齐补丁（v0.0.5 为更早发布，commit `226dc92` 不重写）。v0.0.5 接续 v0.0.3 的 `0.0.x` 版本线（v0.0.3 为前一发布）；中间的 v0.0.4 候选从未发布，已并入 v0.0.5。此前 `v1.0.0` tag/release 属于误跳版本，已撤回（release 与 tag 已删除；提交 `85c02cf` 保留在历史中）；其功能并入 v0.0.3（见更新日志）。

这个项目让长任务始终停留在**同一个 DSH turn** 中，同时持续接收子代理、后台 job、人工、自建 watcher 和 sentinel 事件。等待由宿主事件驱动：不轮询、不注入模型心跳、不冻结会话、也不靠一个悬置的 tool call 维持 turn。WebUI 把中间思维链、文本、工具产出、GenUI 交互卡片和文本化表格收进两级可折叠过程区：每个响应输出完毕后收起，整轮取得合格最终报告后外层收起，只留下最终报告。

项目原名 **dsh-turn-resident**（v0.0.2）。旧 v0.0.2 安装可通过 `scripts/install.sh --upgrade` 就地迁移；见[从 dsh-turn-resident / 旧版本升级](#从-dsh-turn-resident--旧版本升级)。

固定基线：**DSH 0.3.0-rc.4**，其中 `@deepseek-ai/dsh-agent-loop` 与 `@deepseek-ai/dsh-client-ui-chat` 均锁定 **0.3.0-rc.4**。可选视觉适配：**dsh-claude-style 0.23.2/0.23.3/0.23.4**。可选测试集成：**@changfenhuang/dsh-genui 0.18.2**。

## v0.0.6 变更（已发布）

- **简要但有实质内容的中间轮报告**：在长轮次模式（ON/auto、`/long-turn` 强制轮与 manual resident）下，动态系统提示词 section `turn-resident:round-report-style`（主标记 + `:v2` 标记，order `PLAN_POLICY + 10`）要求模型把每个中间/内部轮次的可见回复写成有实质内容的阶段报告——几句话或 3–5 条简洁要点，覆盖做了什么、关键结果/发现/决定、重要产出、下一步或阻塞——但不要在中途倾倒完整最终方案、完整计划/分析或最终交付物。
- **工具与富输出保持一等优先**：该指引只约束可见正文的篇幅，不抑制工具调用或 genUI 卡片、表格等富输出；中间轮仍可按需调用工具，富输出仍属该内部轮次的产出。
- **最终报告综合全部内部轮次**：turn 结束时，最终报告给出完整、自包含的用户报告（完整结果、细节、交付物与未决事项），综合所有内部轮次，而不是仅重复最后一个中间轮或让用户回看前面轮次。
- **启用与机制**：该 section 通过 `ctx.inject(['systemPrompt'])` 按每一步动态求值；在 `auto`、`resident` 以及 forced OFF 轮（含 `/long-turn` 强制轮的第一步 pending hint）中恰好出现一次（常量文本、长度稳定、不随步骤增长），OFF 普通轮则不出现。它不增加用户可见消息、tool 结果、会话记录或额外模型调用；模式不变期间只作为标准 `system/message` admission 出现。该风格契约由模型遵循；manual resident 的结构化两步式最终报告校验/ledger 覆盖保持不变。
- **仅 Host 变更**：UI、kernel、watcher 保持 v0.0.5.1 不变；v0.0.5.1 为前一发布，v0.0.5 为更早发布，均不重写。**真实 3080 验收已通过（t106 39/39，复用既有会话，无新会话）。**

## v0.0.5.1 变更（已发布）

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
- **真实 DSH 运行中轮次归属修复（t101）**：真实 DSH 在 step 开始时会注入非 trigger context；此前以被排除的 context 作为 group anchor，导致整个运行中轮次泄漏到原生 `[data-step-process]` 组。现在节点级排除仅针对 `entry.kind === 'node'`，group 归属由真实过程内容决定；round-events 模式下过滤非 trigger context 成员，空组不渲染；运行中事件留在 round block 内，完成态自动折叠保持不变。新增 `suite-live-context-group`（5 项）。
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
- **仅 UI 补丁**：Host core 保持 v0.0.5 的 `ecd3ba4a…`，kernel/watcher 未变；
  **v0.0.6 的 round-report-style prompt 改动（t96/t98）不包含在 v0.0.5.1 中。**

## v0.0.5 变更（已发布）

- **外层交互行移到最终报告上方**：每个 turn 只有一个外层开关簇，位于所有内部轮次之后、最终报告之前（不再出现在轮次中间）；点击后从最终报告上方向上展开过程，轮次仍保持时间顺序；收起时只保留开关行与最终报告。统计 clip 仍在该开关簇内。
- **轮次事件默认收起**：每个内部轮次默认显示为紧凑的单行标题；点击轮次标题才展开其有界滚动事件列表。该轮次的可见输出报告保持可见。
- **单行简化轮次标题**：标题顺序为 `内部第 N 轮 → 事件指示 → 触发 → HH:MM → 状态 → 时长`；时长放在状态**之后且不加括号**（例如 `内部第 1 轮 思考×2 工具×2 记录×2 用户 19:50 完成 4s`）；页脚、重复的每轮统计与末尾简报已移除；事件指示仍在标题与触发指令之间。
- **OFF 恢复完整主题原生过程呈现**：关闭长轮次模式后不渲染任何常驻节点；原生过程组保留主题的滚动框与逐事件行（不再聚合成单行），与原生 DSH/`dsh-claude-style` 一致；开关仍即时、按会话隔离、无需刷新。
- **新增 `/long-turn` 命令**：`/long-turn <task>` 或 `/long-turn`（armed 下一条消息）通过按 turn 持久化的 force 记录，显式声明并启用该轮长轮次；auto 模式与 UI 都识别该记录。UI 开关关闭时也可生效（仅该强制轮使用长轮次呈现），幂等、不改变持久开关、不跨会话；Host 通过 `ctx.commands.register` 注册，handler 不把命令行发给模型。

- **会话开关改名并内联**：会话级开关文案改为 **长轮次模式**（英文：**Long-turn mode**），移到官方输入框底部控制行、紧邻模型/状态统计左侧，使用正常 flex 流并预留间距（不再 absolute 定位）。开关使用官方 `Switch` 组件（36×20、官方 label 样式），保留 `data-resident-session-switch`/`data-resident-session-enabled` 钩子，内部按钮为 `role=switch`/`aria-checked`。已在 1440/1280/390 与默认/`dsh-claude-style` 双主题下验证零重叠；≤520px 时可见文案收起为无障碍标签，开关轨道仍可点。
- **按会话即时 OFF/ON（含历史）**：开关门控按会话隔离。关闭后立即移除该会话**所有**轮次（包括已渲染历史）的长轮次容器、轮次块、统计行与页脚，立即恢复 DSH 原生 / `dsh-claude-style` 呈现，无需刷新；再次开启立即恢复。其它会话不受影响；仍以持久化的 `plugin:turn-resident/setting` 与 `turnResident/state`、`turnResident/setEnabled` RPC 为真源（默认开启）。2.5s 状态轮询仅在初始加载时恢复 `enabled`，之后只更新展示提示（`mode`/`pendingHolds`/`turnAuto`），**绝不覆盖用户刚提交的开启/关闭**；初始在途响应有 epoch 守卫，标签页隐藏时暂停轮询。
- **内部轮次每事件一行**：长轮次模式 ON 时，所有带过程的轮次——普通单轮、多轮、auto 与常驻——都按逐事件轮次显示；不再显示聚合的“执行 N 次思考 / M 次工具”过程头与主题 process summary；每次思考、工具调用与记录各占一行原生事件行（默认收起在轮次标题后，展开后逐事件显示），同一 step 的多个思考/工具块也各占一行（轮次内无原生 `[data-process-activity]` 头或主题 `data-dsh-claude-summary`）。OFF 仍保持官方/主题原生呈现。轮次事件指示（thinking/tool/record 计数）位于标题右侧、触发指令左侧。每轮全部事件放入一个带滚动条与渐变遮罩的有界滚动框（`max-height: min(360px, 45vh)`）；可见 assistant 输出留在滚动框外（每轮统计页脚已移除）。
- **停止/中断/失败轮次可手动折叠**：外层折叠与自动收起资格解耦——任何带过程的轮次都有可用的外层控制与稳定 key，aborted/error 结束后轮次开关与单个事件行（`[data-disclosure-row]`）仍可点击。外层与轮次控制均带 `data-turn-trigger`，避免 `dsh-claude-style` 0.23.4 的捕获阶段折叠处理器拦截。无合格报告的停止/失败/auto 轮次默认展开且可折叠；此类轮次没有伪造的最终答案，手动折叠时最后一条 assistant 输出会随过程一起隐藏（已文档化的产品决定）。
- **AgentTeams 子代理运行期间保持同一 auto 长轮次**：后台子代理结算通知可能被 AgentTeams mailbox admission 过滤成空的 pre-step decision，旧 kernel 因此误判 turn-end 并提前结束 auto turn。现在 kernel 在空 decision 上重新执行 stop/hold 边界：仍有 holds 则重新武装常驻并再次 park；排队的 `followup`（`next-turn`）在同一 turn 内作为下一步消费；新 `next-step` 消息正常 claim。只有无 holds（auto）、合格报告封口或 OFF fail-open 时才 `turn/end`。headless `auto-subagent-notice` 场景覆盖（单 turn、3 步、4 次 park、被过滤通知、followup+steer 报告同 turn）；Host **550/550**。
- **Host auto 长轮次模式**：会话开关 ON（`enabled=true`，默认）时 Host 进入 auto 长轮次模式，无需显式 `turn_resident_enable`。每个 `agent/turn-stopping` 边界同步检查 pending holds（无 await、无模型调用）：running/stopping 的后台 job、running 子代理后代、活动 watch 与未投递 watcher 事件、sentinel-compat 待处理火（`SentinelCompat.pendingFor(sessionId)`，缺失时回退每会话 `pendingBatches`）。有 hold 时由现有 kernel patch park 并在事件到达时于同一 turn 唤醒；无 hold 则 turn 原生结束（`turn/end completed`）。auto turn 记录 `resident:true, auto:true`；普通 auto 完成即使无 qualified 报告也显示 Completed、默认收起并外露最后答案。`turnResident/state` 增加 `mode:"auto"`、`pendingHolds` 与可选 `turnAuto`；`pendingHolds` 作为 2.5s 轮询的 header 提示（`data-resident-pending-holds` 与 title，仅展示，事件仍是权威）。手动 `turn_resident_enable` 将 auto 升级为严格常驻，`turn_resident_finish` 进入两步式报告协议，OFF 继续 fail-open。
- **长轮次生命周期（双钥匙 wait/finish 意图、owned holds、all-gone 唤醒）**：每个停点由**模型**声明语义意图（完成/等待/继续），**Host** 保证可唤醒性、所有权与边界；用户保留停止、关闭开关与强制结束权。开关 ON 时 auto 默认只等待**本轮拥有且仍 live 的 holds**（本轮出现或增长的 job/watcher/probe/sentinel 计数，以及 running 的子代理/AgentTeams 成员），无关的既有 hold 一律忽略。没有 owned holds 时，等待用户/一次性截止检查点/特定源必须显式调用 `turn_resident_wait`（`sources` 绑定现存 live holds、`awaitUser`、或 `timeoutMs` 1..7 天的一次性截止点）；未知或已 settled 的源、无唤醒路径、会话已关闭或非 auto 模式会被拒绝并返回可执行提示，绝不 park。`turn_resident_finish` 仍走两步式报告协议，其 `detach: true`（auto/强制轮）可在仍有 live holds 时声明完成：当前步结束后结束 turn，不杀 holds、不写持久开关。若 park 空唤醒或所有绑定源消失（AgentTeams 通知被过滤、watcher 过期、子代理 dispose、job 丢失）且没有 awaitUser/计时器，Host 会在同一 turn 注入 synthetic 系统步骤（`等待源结束`/`等待超时`/`等待源丢失`），让模型重新评估，而不是静默提前结束或死等；连续空唤醒有上限（>3 次 fail-open 并记录原因）；不设任意短墙钟上限；restart/resume 丢失 holds 时注入重评步骤。等待状态/原因/绑定源/截止时间经 `turnResident/state`、`plugin:turn-resident/wait` 持久记录与外层 waiting UI 暴露；synthetic 触发事件显示可读标签（如 `系统[等待源结束]`）。core 550/550、UI 160/160 离线覆盖。
- **Watcher sentinel 待处理查询**：`SentinelCompat.pendingFor(sessionId)` 返回未投递 sentinel 火的只读描述符，供 Host auto holds 计入 watcher sidecar 批次；查询不存在时保留每会话 `pendingBatches` 回退。
- **外层展开/收纳动效与官方/主题对齐**：折叠时统计行（现为无 padding 的 clip wrapper `[data-resident-stats="true"]`，内层 `.statsRow`）与所有轮次块在同一动效时钟上一起运动——常驻轮次使用主题的 200ms ease-out（`duration-move`），不再有 50ms delay；原生行保留官方动效，reduced motion 仍立即生效。外层过程按钮与轮次开关均带 `data-turn-trigger`（主题私有依赖：`dsh-claude-style` 0.23.4 的通用折叠处理器用 `[data-turn-process], [data-turn-trigger]` 守卫，因此不会延迟/拦截点击）。最终主题基准（120 行思考 + 工具，1440×1000）：final-answer 最大单帧位移展开 80.6→35.3px、收纳 52.0→35.4px；正常帧最大 13.4–13.5%/帧（双主题，与主题原生 step-process 的 13.4–13.6%/帧对齐）；折叠动效窗口 367→183ms；最差帧 16.8ms、>20ms 帧 0；TaskDuration 124.3→112.1ms。默认主题正常帧最大 13.4–13.5%、183ms。`clickMs` 含 Playwright 派发开销、不是帧指标；原始中位数（展开/收纳）：before-theme 78/40ms、after-theme 68/78ms、after-default 58/73ms。`flow-motion` 混合 closing+revealing 批次 TDZ（`residentBatch`）已修复，双主题 rapid-toggle 回归（70ms 中断+4×55ms）通过。
- **纯回答的 auto/forced 轮也走长轮次容器**：此前仅含最终回答的常驻/强制轮被判定为无过程（`hasTurnProcess` 为 false / `ChatNodeSeat` 隐藏 `resident-process`），导致原生 turn-process 行泄漏并重复显示 `Completed`。现在 auto/forced 常驻轮始终视为过程容器；仅当 `hasProcess !== true` 才隐藏 `resident-process`；`ChatFlow` 在无成员轮次上先创建仅标题的轮次块再放开关，保持 `rounds → stats → toggle → final` 单一顺序。force 记录写入顺序不再影响结果（两种顺序均有测试）；新增 `suite-plain-long-turn`（4 项）；UI **160/160**。
- **DSH 0.3.0-rc.4 基线**：DSH 锁定 **0.3.0-rc.4**（`agent-loop` 与重建 `ui-chat` 0.3.0-rc.4；官方 rc.4 的 `agent-loop`/`ui-chat` 源码与 lib 与 rc.3 逐字节一致，仅包元数据变化）；kernel 覆盖（`agent-loop-0.3.0-rc.4*`）、UI patch（`ui-chat-0.3.0-rc.4.patch`）、安装 pin 与 manifest 已同步。**v0.0.5 已发布并验证：** 离线检查通过（UI **160/160**、Host **550/550**、watcher **142/142**、打包检查）；已安装 v0.0.5 构建上的真实 3080 验收通过 watcher-min **123/123**、job **133/133**、`/long-turn` OFF+ON **13/13**、lifecycle **5/5**（await-user、timeout、finish/detach、no-source、unrelated-hold）、1 小时多事件 auto 长测 **11/11**（单 turn，10:11–11:14 CST，3,773s，6 次唤醒 = 4 job + 2 sentinel，5 次 adapter 请求，0 次 idle 请求，合格最终报告），以及 AgentTeams 多成员窗口 **7/7**（含最终部署后的 captain turn 118：6 次完成通知均作为同 turn 内部步骤，结束时 4 个成员均 idle）。**已知限制：** 实时 lifecycle 运行中 all-gone live 路径为 **NOT_RUN**（现场 harness 缺少 silent-disappear 源），其语义由 headless core **550/550** 与 lifecycle self-test 覆盖；其余 lifecycle 路径均已真机验证。其它已知限制：`pendingHolds` 是轮询 header 提示，不是内联列表 UI；`data-turn-trigger` 依赖主题 0.23.4 的私有守卫，主题升级后需重新审计。此前 v0.0.4 候选从未发布，已并入 v0.0.5；v0.0.3 的结果保留但不替代 v0.0.5 验证。

## v0.0.3 变更（已发布）

- **带状态与总耗时的外层任务容器**：每个符合条件的 turn 有可点击的头部，显示真实状态——运行中、等待中、已完成、失败或已停止——与总耗时（例如 `已完成，用时 5 分 10 秒`，随界面语言本地化）。已完成仅来自持久化 `turn/end` 的 `completed` 原因（常驻轮次还须具备合格最终报告）；耗时取自 `turn/start` 与 `turn/end` 事件时间，活动期间持续更新，不使用 final-report 时间戳。外层过程收起时头部仍可见；最终报告、人工消息以及停止/错误/降级提示始终在外层之外保持可见。
- **累计统计与每轮统计**：执行记录顶部显示任务累计统计，每个内部轮次底部显示本轮独立统计，均来自真实 session/ledger 记录并采用统一口径：`rounds`（内部轮次数）、`thinking`（含思维链的响应记录数）、`output`（含可见文本的响应记录数）、`tool`（响应记录上的工具调用块数，不重复计入工具结果）、`record`（产生内容的响应记录数，每 step 一条，含最终报告步骤）。每条记录只归属一个内部轮次，外层累计等于各轮之和；不做估算，也不把 token 计入这些计数。
- **会话级开关**：输入框下方右对齐、文案为 **长任务模式**（英文：**Longer turn**）的会话级开关只控制当前会话中本插件的呈现与任务处理，不改变全局插件安装、启用或配置。设置持久化为 session log 的插件记录 `plugin:turn-resident/setting`（`{v: 1, enabled, time, source}`）；同一会话最后一条生效，会话之间互不影响，新会话与没有记录的旧会话默认**开启**。刷新、切换会话与宿主重启后重放 setting，历史记录保留。Host 提供 `turnResident/setEnabled` 与 `turnResident/state`，`turn_resident_status` 包含 `enabled`。v0.0.3 不新增模型工具或 slash 命令（`/long-turn` 于 v0.0.5 加入）。**开启不会自动进入常驻模式**：普通任务仍是原生 DSH turn，除非显式开启常驻（`turn_resident_enable` 或 `autoEnable: true`）。**关闭为 fail-open**：parked turn 被唤醒并按原生方式关闭，未完成的 finalizing/report 状态清空，该会话后续常驻/watcher/sentinel 处理被拒绝或忽略，原生 DSH 行为不受影响。再次开启对后续事件或下一 turn 生效，不会自行恢复先前 parked 状态。开关位于输入框 dock 的正常流中（空间不足时换行到右对齐的第二行），不会与主题底部统计行重叠。关闭期间该会话页面回退为 DSH 原生渲染（开关本身保持可见可点）；再次开启恢复插件渲染，并依据保留的会话记录重建历史 turn 的插件呈现。
- **内部轮次有界滚动**：每个内部轮次的原生过程内容有 `min(400px, 50vh)` 的最大高度上限、独立纵向滚动条（`overflow-y: auto`）、清晰边界与上下线性渐变遮罩，不再让页面无限纵向增长；不设第二层外层滚动，原生思考/工具折叠与交互在滚动区内保留。
- **轮次折叠保留可见输出**：折叠内部轮次只折叠该轮的思考、工具调用与过程记录；该轮可见的 assistant 输出文本与页脚统计保持可见。只有外层折叠才隐藏全部过程。
- **去除多余竖线**：移除用户提示词左侧装饰线，以及收起后的过程/状态行与最终报告之间的竖线。
- **最终总结与阶段总结的边界**：阶段总结是轮次内部的普通 assistant 文本；常驻轮次只有在 `plugin:turn-resident/final-report` 记录为 `qualified`、`reportSeq` 指向最后一条 assistant 消息且持久化 turn 以 `completed` 结束时，才标记为已完成。此前 phase 仍为 finalizing/active，不显示为已完成。
- **兼容 dsh-Go 的两步式最终报告**：先由 `turn_resident_report_submit` 记录覆盖（该步不写报告正文），下一个 assistant 响应以纯文本、无工具调用的最终报告呈现，由 Host 校验并封口。这使最终报告在 dsh-Go 移动端保持在折叠过程之外（仅行为兼容，不拷贝、不修改 AGPL-3.0 的 dsh-Go 代码）。把报告正文与 `turn_resident_report_submit` 放在同一步会被拒绝并退回修订；旧布局的历史 turn 不改写，dsh-Go 仍可能折叠其报告文本；DSH Web 呈现不受影响。

## 仓库名与已安装 bundle 包的关系

- 仓库（以及根 `package.json`，标记为 `private`）名为 **dsh-longer-turn**，是发布仓库，包含安装脚本、payload、源码、构建脚本与 manifest。
- `plugin-package/dsh-longer-turn/` 是真正的、自包含的 **DSH bundle 包**，名称同样是 **dsh-longer-turn**（`dsh.bundle.patch -> ./cordis.patch.yml`）。`scripts/install.sh` 把它复制进 DSH home、软链到 profile 的 `node_modules`，并写入 profile 的 `dependencies` 与 `dsh.profile.bundles`。两处同名是有意为之：仓库分发的是同名包，而 DSH 实际加载并显示在 Plugins 页面的是内嵌的 bundle 包。

## 特性

- **跨小时、跨天保持同一 turn**。等待期间 turn 保持打开；输入与事件在宿主内唤醒同一 turn。只有显式完成、用户取消/关闭、插件卸载或致命错误才会收尾。
- **事件驱动，空闲零模型调用**。parked 等待不使用定时器，不调用模型；30 小时虚拟时钟测试验证等待期间模型请求数为 0。
- **所有事件来源**。人工排队/插话、子代理消息与结算、后台 job、Host watcher（文件/目录、进程、端口、命令、HTTP、时间/超时、webhook）和 sentinel。事件来源原样保留，重试幂等。
- **显式完成协议（两步式最终报告）**。`turn_resident_finish` 进入最终报告阶段；模型先调用 `turn_resident_report_submit` 提交 `coveredSteps` 与 `unresolved`（不含报告正文；第 1 步），随后下一个 assistant 响应必须以**纯文本、无任何工具调用**写出完整可见的最终报告（第 2 步）。Host 在纯文本停止边界校验覆盖（台账排除两个报告尝试步骤）并确认无遗留输入后封口。缺项或把报告正文与工具调用放在同一步都会被拒绝并在同一 turn 内退回修订。合格的最终报告是 turn 最后一条 assistant 消息（`reportSeq` 指向该纯文本步骤）。
- **dsh-Go 移动端最终报告外露兼容**：两步式协议同时修复最终报告在 dsh-Go 客户端被收进折叠过程的问题。普通模型没有 provider `final_answer` 签名时，dsh-Go 只有在最后一条含正文的 assistant 消息之后没有任何工具/助手行时，才按位置把它视为最终回答；旧协议在同一响应里写报告并调用 `turn_resident_report_submit`，报告正文后留下工具行，导致 dsh-Go 把报告折进过程。改为先提交覆盖、再由下一条纯文本步骤输出报告后，报告是 turn 最后一条 assistant 消息且其后无工具行，因此保持在折叠过程之外。这只是插件侧协议修复：不修改 dsh-Go，也不拷贝其任何代码（dsh-Go 为 AGPL-3.0）；DSH Web 行为不变（仍依据 `plugin:turn-resident/final-report` 记录呈现）。
- **WebUI 任务容器与折叠**：外层容器在 turn 运行、等待或完成时都可用；可点击头部显示真实状态/总耗时，内部轮次多于 1 轮时显示轮次计数（`过程 · N 轮` / `过程已收起 · N 轮`，随界面语言本地化；0/1 轮省略）。内部轮次按触发来源分组，各有头部、有界滚动的过程体、状态与末条文本/页脚统计；原生步骤收纳框保持嵌套。取得合格报告的已完成轮次默认收起外层过程，只保留最终报告、人工消息以及停止/错误/降级提示；符合条件的普通已完成轮次也使用同一外层收纳。折叠节点保持挂载（`hidden="until-found"`），GenUI 交互状态在折叠/展开间完整保留；流式思维链、文本、工具、GenUI 卡片和表格仍走 DSH 原生/主题渲染管线。
- **兼容 `dsh-claude-style`**。常驻/普通轮次折叠内继续保留原生步骤分组，思维链和工具行通过 `dsh-claude-style` 的收纳框呈现而不是被平铺。重建后的 UI 保留官方 stylesheet 身份与主题 CSS 集成依赖的压缩 CSS 序列化，优先使用主题令牌，支持明暗、六套配色、窄屏、键盘导航、Reduced motion 与浏览器查找揭示。
- **Watcher 工具输出无损 JSON**。`watch_*` 工具结果使用 JSON 安全序列化：省略 `undefined`/函数，非有限数字与数组空洞转为 `null`，`-0` 转为 `0`，大整数输出为字符串而不是抛错。
- **Plugins 页面可见并可管理**。安装后侧栏 **Plugins** 的 **Installed plugins** 显示 **长任务常驻 (dsh-longer-turn)**（英文界面为 **Longer Turn (dsh-longer-turn)**），包含描述、图标与四个组件行（`turn-resident-agent-loop`、`turn-resident`、`turn-watcher`、`turn-resident-ui-chat`）。关闭 bundle 会将其从 `dsh.profile.bundles` 移除并恢复内置 `agent-loop` 与 `ui-chat` 行；重新开启即恢复 bundle 层。
- **诚实恢复**。parked 是进程内状态。宿主重启后恢复 watcher 与未处理事件，旧 turn 由带可见降级说明的新 turn 接替，不会伪装成同一 turn。

## 安装原理

DSH 0.3.0-rc.4 没有公开 API 能在不阻塞 `agent/turn-stopping` 的前提下停驻 turn，也没有可改变整轮折叠语义的扩展槽。因此本项目把三部分作为一个可管理的 bundle 一起交付：

1. **最小内核补丁** — `@deepseek-ai/dsh-agent-loop@0.3.0-rc.4`，在所有 `turn-stopping` 监听器结算之后增加显式 parked 阶段。
2. **Host 插件** — `turn-resident`（parked 生命周期、事件入口、输出台账、完成协议、控制工具）与 `turn-watcher`（watcher、sentinel 兼容）。
3. **重建的 `@deepseek-ai/dsh-client-ui-chat@0.3.0-rc.4`**，加入两级常驻折叠层。

`scripts/install.sh` 会把 bundle 包暂存到 `$DSH_HOME/longer-turn/plugin/dsh-longer-turn`，在包内建立私有 `node_modules` 软链以经运行中的 DSH 安装解析 `@deepseek-ai/*`，在 profile 的 `node_modules` 建 `dsh-longer-turn` 软链，把 `"dsh-longer-turn": "link:<staged>"` 写入 profile `dependencies` 并把 `dsh-longer-turn` 追加到 `dsh.profile.bundles`，profile `cordis.patch.yml` 只追加场景专属 extras。bundle patch 自身负责禁用内置 `agent-loop`/`ui-chat` 行并插入常驻行。全局 DSH 安装永远不会被修改。

> **注意**：修改正在运行的 DSH profile 会触发 DSH 热重载插件，可能中断进行中的 turn。请在当前没有长任务运行时安装、升级或回滚。开启 profile 热重载时 bundle 开关可以免重启生效；客户端模块变更可能仍需重启 `dsh web` 并刷新页面。

## 安装

前置：DSH 0.3.0-rc.4、Node.js ≥ 20、Python 3、`patch` 或 Python 回退。可选：`dsh-claude-style` 0.23.2/0.23.3/0.23.4 以获得主题化呈现。

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn

# 安装到真实 DSH profile（会先备份）。
bash scripts/install.sh \
  --dsh-home "$HOME/.dsh" --profile web \
  --allow-real-profile
```

DSH 安装路径以可移植方式发现：优先 `DSH_INSTALL_DIR` 或 `--dsh-install <dir>`，否则通过 `npm root -g` 找 `@deepseek-ai/dsh`，再否则使用 `PATH` 中的 `dsh` 可执行文件。安装版本必须恰好为 `0.3.0-rc.4`。

然后重启 `dsh web`（若 DSH 跑在宿主终端，请在宿主执行）并刷新浏览器。

安装器会写入：

- 暂存的 bundle 包与 watcher 状态：`~/.dsh/longer-turn/`
- 当前 `package.json` 与 `cordis.patch.yml` 的备份：`~/.dsh/profiles/web/backups-longer-turn/<时间戳>/`（唯一、只追加目录）
- profile `dependencies` 与 `dsh.profile.bundles` 中的 `dsh-longer-turn`、`profiles/web/node_modules/dsh-longer-turn` 软链，以及（需要时）`~/.dsh/profiles/web/cordis.patch.yml` 中一小段生成块（用于保留的 `ui-chat` 设置或隔离测试 extras）
- 安装状态：`~/.dsh/longer-turn/install-state.json`

### 先在隔离环境试用

```bash
bash scripts/install.sh \
  --dsh-home /tmp/dsh-longer-turn-home --profile web \
  --fresh-profile --shadow /tmp/dsh-longer-turn-shadow \
  --with-theme
```

`--shadow` 生成一个使用重建 `ui-chat` 的一次性 DSH 运行时；`--fresh-profile` 使用最小 profile。此模式不触碰真实 profile。不加 `--shadow` 时由 bundle patch 在隔离 profile 内直接挂载包内 UI（profile 模式）。

### 从 dsh-turn-resident / 旧版本升级

`install.sh --upgrade` 执行的是**就地迁移**，不会整份恢复旧安装备份：

```bash
# 可选：只读预览 patch 迁移结果：
python3 scripts/profile-migrate.py \
  --patch ~/.dsh/profiles/web/cordis.patch.yml \
  --state ~/.dsh/turn-resident/install-state.json --diff

# 迁移旧 dsh-turn-resident v0.0.2 安装：
bash scripts/install.sh \
  --dsh-home "$HOME/.dsh" --profile web \
  --allow-real-profile --upgrade
```

`--upgrade` 做以下事情：

1. 先把**当前** profile 的 `package.json` 与 `cordis.patch.yml` 备份到新的时间戳备份目录。
2. 用 `scripts/profile-migrate.py` 只删除安装器生成的 patch 块（旧 `# ---- turn-resident package block ...` 标记及其生成的条目：`agent-loop`/`ui-chat` disable 与 `turn-resident-*` 的 insert）。其他所有 profile 改动——安装后改过的依赖与 bundle 选择、其他插件配置（例如修改过的 `agent-default-model` provider/model）——原样保留。
3. 原样保留当前 profile `dependencies` 与 `dsh.profile.bundles`，只追加/更新 `dsh-longer-turn` 条目。
4. 把旧 `watcher-state` 复制到 `$DSH_HOME/longer-turn/watcher-state`，并保留旧 `$DSH_HOME/turn-resident` root，使回滚能恢复到可用的上一版安装。
5. 若迁移后仍检测到旧内容，会以退出码 9 中止且不修改 profile patch。存在任一安装状态时，不带 `--upgrade` 的安装会被拒绝（退出码 5）。

对已安装 `dsh-longer-turn` 的升级同样就地剥除其自身生成的块，并沿用最初的回滚基线（升级前快照记录在 `upgradeSnapshotDir`）。

## 回滚 / 卸载

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` 只回滚**活动安装**：

- 若存在 `$DSH_HOME/longer-turn/install-state.json`，恢复备份的 profile `package.json` 与 `cordis.patch.yml`，删除安装器创建的 profile `node_modules` 软链（含 `dsh-longer-turn`），按标记移除包生成的 shadow 运行时，并删除 `$DSH_HOME/longer-turn`。
- 否则若存在旧 `$DSH_HOME/turn-resident/install-state.json`，则回滚旧安装布局。
- 旧布局 `--upgrade` 之后，**第一次**回滚恢复升级前的 profile 并删除 `$DSH_HOME/longer-turn`，保留下来的旧 `$DSH_HOME/turn-resident` 仍可使用；确实要连旧布局一起回滚时再执行第二次回滚。
- 不要用 Plugins 页面的卸载按钮替代 `scripts/rollback.sh`：插件管理器卸载走包管理操作，不会恢复安装脚本的 profile 备份。

之后重启 `dsh web`（若只改了客户端资源则刷新即可）。

## 开启常驻模式

常驻模式**按会话默认关闭**，与默认**开启**的会话级插件开关相互独立；打开会话开关不会自动开启常驻模式。

- 在会话中让代理调用 `turn_resident_enable`（工具：`turn_resident_enable`、`turn_resident_disable`、`turn_resident_status`）。任务真正完成时调用 `turn_resident_finish`；随后模型先调用 `turn_resident_report_submit` 记录覆盖，再在下一个 assistant 响应中以纯文本、无工具调用写出完整可见的最终报告。
- 或在 profile patch 中覆盖 `turn-resident` 行并设置 `autoEnable: true`，让新会话自动进入常驻。
- 关闭会话开关会立即对该会话 fail-open（parked turn 唤醒并按原生方式关闭，后续常驻/watcher/sentinel 处理被拒绝或忽略，原生 DSH 继续正常工作）。设置保存在 session log（`plugin:turn-resident/setting`），缺省为开启，刷新、切换会话与宿主重启后保持正确。

代理可用的 watcher 工具：`watch_create`、`watch_list`、`watch_cancel`、`watch_status`。

`residentProcess` 默认值为 `extended`，符合条件的普通已完成轮次也会使用外层收纳（内部保留原生步骤分组）。若要让两级折叠只作用于显式常驻轮次，在 `turn-resident-ui-chat` 行配置中设为：

```yaml
residentProcess: resident
```

## Sentinel 与 watcher

内置 watcher 服务在 Host 侧运行，并通过同一事件入口唤醒常驻 turn。对于 sentinel：

- 活动的未打补丁 `dsh-sentinel`（0.16）通过 sidecar（`$DSH_HOME/sentinel.jsonl`）；兼容层把常驻触发送入当前 turn，并抑制重复的 idle followup。
- 使用打补丁的 sentinel（0.17）时，兼容层自动停用自身投递，避免双投。上游可选补丁位于 `payload/optional/`。
- watcher 事件在投递前先持久化稳定 ID，重试不会重复消费。

## 从源码构建 UI 与重新生成 manifest

重建后的 UI payload 已随仓库提交。如需针对本机 DSH 0.3.0-rc.4 安装从 `source/ui-chat` 重新构建：

```bash
npm install                 # 安装 esbuild 0.25.12；也可用 ESBUILD_MOD 指向已有 esbuild 模块
export DSH_INSTALL_DIR=/path/to/@deepseek-ai/dsh   # 若 npm root -g / dsh 能解析到则可省略
node scripts/build-ui.mjs
python3 scripts/sync-plugin-package.py .
python3 scripts/make-manifest.py .
```

`build-ui.mjs` 写入 `payload/ui/ui-chat/lib/client.js` 与 `lib/index.js`，过滤构建期文件注释以保证 bundle 不含本机绝对路径，并使用官方 stylesheet 键（`src/client/...`）与压缩 CSS。`sync-plugin-package.py` 把运行时子集复制到 `plugin-package/dsh-longer-turn/payload/`。`make-manifest.py` 为 `payload/` 与 `plugin-package/dsh-longer-turn/` 下全部文件记录 SHA-256，并生成可选的整仓库文件列表。

## 仓库结构

```
plugin-package/dsh-longer-turn/  DSH bundle 包（package.json、cordis.patch.yml、
                                 locale/row-locale、docs、icon、payload）
payload/
  host/turn-resident/            Host 核心插件
  host/turn-watcher/             watcher 与 sentinel 兼容
  kernel/                        agent-loop 0.3.0-rc.4 覆盖文件、补丁与 apply.sh
  ui/ui-chat/                    重建后的客户端 bundle
  ui/ui-chat-0.3.0-rc.4.patch    相对上游 ui-chat 源码的 unified diff
  optional/                      可选 sentinel 补丁
source/ui-chat/                 修改后的 ui-chat TypeScript/CSS 源码
scripts/
  install.sh  rollback.sh  profile-migrate.py  make-shadow.mjs
  build-ui.mjs  sync-plugin-package.py  make-manifest.py
manifest.json                   固定版本与文件哈希
CHANGELOG.md  CHANGELOG.zh-CN.md 版本历史
LICENSES/  THIRD_PARTY_NOTICES.md
```

## 已知限制

- 锁定 **DSH 0.3.0-rc.4**；DSH 升级后需要重新生成内核补丁与 UI 覆盖并重新验证。
- parked 无法跨宿主进程重启保留；恢复会创建一个带可见说明的新 turn。
- `dsh-claude-style` 是可选的；未安装时控件回退到宿主令牌。
- sentinel 可选兼容补丁已在上游提出 [fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23)；合并前仍随 `payload/optional/` 提供。
- `turn-resident-ui-chat` 组件行在 Plugins 详情页会将其模块说明符显示为本机文件路径；这是客户端模块包身份解析所需，仅影响展示（行标题与本地化元数据正常显示）。
- dsh-Go 最终报告外露依赖两步式最终报告（先提交覆盖，再以下一个纯文本、无工具调用的 assistant 响应写报告）。把报告正文与 `turn_resident_report_submit` 放在同一响应的步骤会被拒绝并退回修订，不提供 dsh-Go 可用的同一步回退；旧布局的历史 turn 不改写，dsh-Go 仍可能折叠其报告文本，DSH Web 仍依据 final-report 记录正常显示。
- 启用 `dsh-claude-style` 0.23.3/0.23.4 时，在 **Plugins** 页面开/关 `dsh-longer-turn` bundle 会触发一条主题 `pageerror`（`sodium: …ChatView.module.css no longer carry the rules the table rewrites`）。这是主题 Sodium head observer 在 ui-chat 模块的 stylesheet 节点被断开/替换时的 stale-sheet 缺陷，并非重建 UI 引起：只用官方 ui-chat 替换同一 style 节点也能复现，且 bundle 开关本身仍正常生效。Chat 页面加载时 console 零错误、Sodium 规则改写正常；最小修复应在主题刷新守卫中（当被跟踪 stylesheet 因节点断开而消失时不要报缺规则）。
- 写入真实 profile 与重启 `dsh web` 需要用户显式批准；脚本只有在传入 `--allow-real-profile` 时才会写入真实 `~/.dsh`，且重启始终由用户/宿主执行。

## 验证

**v0.0.6 已发布并验证（2026-12-19）于 DSH 0.3.0-rc.4 与主题 0.23.4**：Host core 套件 **564/564 PASS**（含 `round-style-auto`、`round-style-off`、`round-style-forced-off` 与 manual resident：主+v2 标记恰好一次、长度稳定、`substantive`/`toolRich`/`allRounds` 词句、OFF 不出现、无额外可见消息；report-structure 31/31）；WebUI 套件 **186/186 PASS**（保持 v0.0.5.1 UI）；watcher **142/142 PASS**；Plugins 可见性/开关 **8/8**；联合冒烟 **22/22 shadow + 22/22 profile**；manifest 0 mismatch；`after-turn-upgrade.sh --dry-run` preflight OK。**真实 3080 验收（t106）：39/39 PASS**，在已安装 v0.0.6 构建上复用既有会话（无新会话；30 项经校验 DOM/会话检查 + 9 项安装/运行检查）：system/message 含主+v2 标记恰好一次、长度稳定，并包含“实质简要/3–5 要点/保留工具+genUI/综合全部内部轮次”词句，不泄漏到可见消息；单 turn（`turn/start` seq 140 → `turn/end` seq 195 completed），2 个 job 注册并结算，2 次 tool-job 唤醒均在同 turn（steps 2/3）；2 个 DOM 内部轮次——阶段轮（seq 222）prose 310 字符/3 要点 + ```dsh-ui 2 行状态表，DOM round block `genuiCount=2`、`outputLen=1755`（genUI 在中间轮被使用并保留，非完整最终交付物）；最终轮（seq 238）raw 1179 字符（prose 717）+ 最终表，覆盖 `V006_STAGE1`/`stage1.done` 与 `V006_STAGE2`/`stage2.done`，长于中间轮、非重复、综合措辞、晚于最后一次唤醒、可见；工具 `bash`、`validate_dsh_ui`、`skill(genui)`，无意外工具错误，turn 未 error/aborted，无 console/page errors。首跑（turn 6）仅因 prompt 允许阻塞 `job_output(wait:true)` 而无中间可见文本（产品注入正常）；turn 7 禁止阻塞等待并要求每次通知做阶段汇报后通过。两个 job 几乎同时结算（seq 218/220），故阶段汇报为批量唤醒：2 个内部轮次，而非 3 个。v0.0.5.1 仍为前一发布且不重写；v0.0.6 仅变更 Host prompt 层。

**v0.0.5.1 已发布并验证于 DSH 0.3.0-rc.4 与主题 0.23.4**（离线检查未改动真实 profile）：WebUI 套件 **186/186 PASS**——覆盖全面视觉对齐、运行中内部轮次自动展开、轮次头部跑马灯/右侧 meta 对齐、移除事件间细线、事件行等宽、动效/keyframes 断言与真实 DSH live-context 分组归属（`suite-live-context-group` 5 项）；Host 套件 **550/550 PASS**（保持 v0.0.5 Host `ecd3ba4a…` 未变）；watcher **142/142 PASS**；Plugins 可见性/开关 **8/8**；联合冒烟 **22/22 shadow + 22/22 profile**；manifest 0 mismatch；`after-turn-upgrade.sh --dry-run` preflight OK。**真实 3080 同会话复验（t103）：27/27 PASS**（已安装 v0.0.5.1、复用现有会话、未新建会话）：运行中轮次 header open/aria true；`[data-resident-round-events-content]` 可见并含 2 条 tool 行 + context 行，outsideCount=0，无可见原生 step-process 泄漏；稳态采样 5/5 干净；完成后轮次自动折叠且行仍挂载；border-top=0、等宽（742.39 px，x=339.61）、无横向溢出、header/meta/duration/final 报告完整、无 resident console/page 错误。首次 live smoke（t100）19/21，暴露真实 DSH context 注入路径下运行中轮次原生泄漏；t101 修复 live-context 分组归属。v0.0.5 为前一发布，不重写。v0.0.5.1 **不包含** v0.0.6 的 round-report-style prompt 改动（t96/t98）。已知限制：A10 count roll 为整计数滚动（非逐位）；跑马灯单次滚动；column 模式过程框在 shadow 下验证（真实 profile 使用 `processRows=flat`）；轻微瞬时——turn 开始约前 3 帧，2 条 context 行可能短暂出现在 round events 外 / 1 个原生 wrapper 中，随后收敛（稳态 5/5 干净）。

**v0.0.5 已发布并验证于 DSH 0.3.0-rc.4 与主题 0.23.4**（离线检查未改动真实 profile）：WebUI 套件 **160/160 PASS**——覆盖外层交互行位于最终报告上方、轮次事件默认收起、单行简化轮次标题、OFF 主题原生滚动框/逐事件行、官方 `Switch` 1440/1280/390 双主题布局、`/long-turn` 在开关 OFF/ON 下的按 turn 强制生效、纯回答 auto/forced 轮、按会话历史 OFF/ON、auto 完成呈现/`pendingHolds`、waiting 状态/synthetic 触发标签、外层动效与 TDZ/rapid-toggle/stale-poll 回归；Host 套件 **550/550 PASS**（含 `/long-turn`、auto holds、wait/finish/detach 意图、owned holds、all-gone/timeout/lost-holds 与 resume）；watcher 套件 **142/142 PASS**（含 `resident-gate` auto sentinel 投递与 `SentinelCompat.pendingFor`）；Plugins 可见性/开关 **8/8**；联合冒烟 **22/22 shadow + 22/22 profile**（内部与公共）；manifest 0 mismatch；`after-turn-upgrade.sh --dry-run` preflight OK。**最终构建真实 3080 验收**全部通过：watcher-min **123/123**（stamp 2026-12-19T0028）、job **133/133**（stamp 2026-12-19T0045）、`/long-turn` **13/13**（stamp 2026-12-19T1018，OFF+ON）、lifecycle **5/5**（stamp 2026-12-19T1020：await-user、timeout、finish-detach、no-source、unrelated-hold）、1 小时多事件 auto **11/11**（stamp 2026-12-19T1012，10:11:15–11:14:08 CST / 3,773s 单 turn，6 次唤醒 = 4 job + 2 sentinel，5 次 adapter 请求，0 次 idle 请求，合格最终报告/结束），AgentTeams `--members` turn 114 **7/7** 与最终部署后 captain turn 118 **7/7**（6 次完成通知作为同 turn 内部步骤，结束时 4 个成员均 idle）。**已知限制：** 实时 lifecycle 运行中 all-gone live 路径为 NOT_RUN（现场 harness 缺少 silent-disappear 源）；all-gone 语义由 headless core **550/550** 与 lifecycle self-test 覆盖，其余 lifecycle 路径均已真机验证。v0.0.4 从未发布，旧 12 小时计划已取消；v0.0.3 的真实验收证据保留为历史。

**v0.0.3 已发布并验证**于 **DSH 0.3.0-rc.3** 与可选主题 `dsh-claude-style` **0.23.2/0.23.3**：

- **WebUI 套件**：102/102 PASS——外层任务容器/状态/耗时、累计与每轮统计、有界滚动与渐变、轮次折叠语义、会话开关在 1440/1280/390 与主题 0.23.3 下的布局（不与底部统计行重叠）、GenUI/DOM 身份保持、降级/拒绝/无报告路径、两步式最终报告呈现。
- **Host 核心**：verify 402/402 PASS，另 report-structure 31/31 PASS（两步式最终报告成功、缺覆盖、同一步拒绝、报告步骤含工具调用、残留输入、修订、finalizing 中 OFF fail-open、dsh-Go 位置回退规则、旧会话 fixture）。
- **真实 3080 验收**（已安装 v0.0.3 bundle、DSH 0.3.0-rc.3、主题 0.23.3）：vNext UI 审计 42/42；watcher-min 会话（2026-12-16T21:45）`90-verify` `ok=true`、`failed=[]`；后台 job 会话（2026-12-16T22:45）98/98 项通过。
- **打包检查**：Plugins 可见性/开关 8/8（内部与公共）；联合冒烟 22/22 shadow + 22/22 profile 模式（内部与公共）；安装/回滚重复演练；manifest 0 mismatch；`after-turn-upgrade.sh --dry-run` preflight OK。
- 既有 v0.0.2 版本线功能保持通过：30 小时虚拟时钟常驻且等待期零模型调用、完整事件矩阵、真实 `dsh-genui` 与 `dsh-claude-style` 集成、watcher 工具无损 JSON、保留当前 profile 配置的旧布局 `--upgrade` 迁移。隔离测试未修改真实 profile。

## 许可证与致谢

项目代码：[MIT](LICENSE)。上游声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。

WebUI 的任务容器版式、状态/耗时文案、折叠行为与 process-summary 约定以 DSH 官方 turn-process 视图和 `dsh-claude-style` 0.23.2/0.23.3/0.23.4（MIT License，Copyright (c) 2026 Nwflower）的交互/视觉语言为参考，并在安装该可选主题时使用其公开的 `--dsh-claude-*` CSS 自定义属性。本仓库未拷贝或再分发任何 `dsh-claude-style` 源码或样式表代码；其 Sodium 渲染引擎（PolyForm Shield）以及字体/美术资源未被使用或再分发。详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [`LICENSES/dsh-claude-style-MIT.txt`](LICENSES/dsh-claude-style-MIT.txt)。
