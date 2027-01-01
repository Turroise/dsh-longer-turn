# dsh-longer-turn

事件驱动的常驻单轮执行与可折叠过程收纳（DSH 0.4.0-rc.2）。

这个 bundle 把三部分作为一个可在 Plugins 页面管理的条目一起安装：

- **常驻单轮内核覆盖** — 用打过补丁的构建替换内置 `agent-loop` 行：所有 `agent/turn-stopping` 监听器结算后显式进入 parked 阶段，靠 inbox 事件唤醒，等待期间零模型请求、无定时器、无阻塞工具调用。
- **Host 插件** — `turn-resident`（parked 生命周期、事件入口、输出台账、`turn_resident_*` 工具、最终报告协议）与 `turn-watcher`（file/directory/process/port/command/HTTP/time/webhook watcher 及 sentinel 0.16/0.17 兼容层）。
- **重建的 `ui-chat`** — 每条响应的过程条目与整轮外层收纳。折叠时所有过程节点保持挂载（`hidden="until-found"`，包括 GenUI 卡片与表格），展开后交互状态完整；轮次结束且有合格最终报告时，只保留最终报告、人工消息以及停止/失败/降级提示。

## 在 Plugins 页面管理

安装后 `dsh-longer-turn` 会出现在侧栏 **Plugins** 的 **Installed plugins** 列表中，显示标题、描述与组件行。关闭该 bundle 会移除 bundle 层并恢复内置 `agent-loop`/`ui-chat` 行；重新开启即恢复完整功能。组件行 `turn-resident-agent-loop`、`turn-resident`、`turn-watcher`、`turn-resident-ui-chat` 支持常规的行开关与插件管理 API。

v0.0.8（候选）中，主代理/root 会话 ON 的新 turn 先以 **standby** 启动（原生直通）；仅 `/long-turn`、本轮拥有的异步 hold 或人工注入时升级 resident。resident 为 finish-only：调用 `turn_resident_finish`（`outcome: complete` 或 `gate`）后写出综合全部内部轮次的纯文本、无工具调用最终总结（v0.1.3 最终：无提醒注入；有 hold 静默 park、无 hold 隐式完成、不合规 final 按 `finish-summary-rejected` fail-open；`registerFinishGuard` 单次调用内结束前检查）。`subagentDecisionProtocol` 默认 OFF；旧 manual 工具（`turn_resident_enable`/`disable`/`report_submit`）已在 v0.0.8 移除。纯文本最终报告在 dsh-Go 移动端保持在折叠过程之外（仅行为兼容，不拷贝、不修改 dsh-Go 代码）；宿主 drain 兜底无法伪造 assistant 消息。**不要给 `cordis.patch.yml` 的 `turn-resident` 行添加 `config:` 覆盖**，否则设置页保存会被 configEditor 拒绝；默认值由 Host Config schema 提供。


## v0.1.5：standby 显式等待升级同一 turn（候选 2026-12-28；契约不变）

- **根因**：主会话 turn 以原生 standby 启动（auto 模式 ON、无本轮拥有的宿主 hold）时，`declareWaitIntent` 命中早期的 `!isResidentTurn(state)` 守卫，`turn_resident_wait` 被以 `reason:'standby'` 拒绝；该 turn 随后原生完成，后续回复只能新开 turn，而无法延续同一长轮次。
- **修复**：先校验等待请求（保留守卫：unknown-agent/not-main-session/global-disabled/draining/no-open-turn/session-disabled/not-auto-mode/finish-detached；unknown-source/no-wake-path）。原生 standby 中会话与全局均启用且等待合法时，在记录 wait 前调用 `promoteTurn(state,'explicit-wait',{force:false})` 升级同一 turn，然后 park 并在同一 turn 内唤醒。无效等待与会话禁用不会升级。
- **工具说明**：`turn_resident_wait` 增加一句简洁说明；`MAIN_POLICY_PROMPT` 与其它升级触发（lazy auto-hold、人工 steer、dsh-bridge 入站、`/long-turn`）不变；prompt/tools 仍按 turn 静态冻结。
- **契约不变**：`turn_resident_finish`、`turn_resident_status`、`/long-turn`、设置、Timeline 与 UI。
- **验证（隔离 DSH 0.4.0-rc.2）**：Host core **237/237**（新增 `standby-explicit-wait` 10 项、`standby-wait-negatives` 7 项）+ final-exposure **24/24**。真实 profile live v0.1.5：**NOT_RUN**（待安装+重启）；v0.1.4 历史真机 22/22；v0.1.4 从未发布，由 v0.1.5 取代。

## v0.1.4：DSH 0.4.0-rc.2 适配（候选 2026-12-27；未发布，由 v0.1.5 取代；契约不变）

- **基线迁移**：DSH 0.4.0-rc.2；`agent-loop`/`timeline` 内核重新基线（补丁重放到 0.4 源码；Timeline 0.4 client + `dsh-auxiliary-model` peer）；`ui-chat` 重基线到 0.4 上游 + 本插件改动；`engines.dsh >=0.4.0-rc.2 <0.4.0`；旧 rc.5 kernel/patch 移除。
- **Host 0.4 API**：`attached` 前景 job 不计入异步 hold；不再依赖 `agentLoop.create`/agent-carrier。
- **Timeline auxiliary-model**：使用 `AuxiliaryModel` 与 `config.reasoningEffort`；旧 `reportReasoningEffort` 会被带迁移提示拒绝。
- **契约不变**：`registerFinishGuard`、state/stop/finish、Timeline 工具与无提醒停点行为；`dsh-agent-factory` 0.0.10（兼容 0.0.8+）集成不变。
- **验证**：Host 220/220 + 24/24；UI 234/234；verify 22/22；watcher 143/143；配置/打包 26/26；plugin-list 8/8 PASS；joint smoke 22/22 + 22/22 PASS（隔离 0.4.0-rc.2）。真实 profile live v0.1.4：候选时为 NOT_RUN；随后在 DSH 0.4.0-rc.2 真机安装并 **PASS 22/22**（2026-12-27；历史记录，从未发布）。

## v0.1.3 final（2026-12-26 已发布）：DSH 0.3.0-rc.5、无提醒停点、waitIntent 修复、registerFinishGuard、dsh-agent-factory 0.0.8（最终候选 2026-12-26；含未发布的 v0.1.2）

- **DSH 0.3.0-rc.5 适配**：agent-loop/timeline/ui-chat payload 全部 0.3.0-rc.5；`engines.dsh: >=0.3.0-rc.5 <0.3.0`；修复 rc.5 兼容门禁把 rc.4 Timeline 行禁用的问题（Timeline 恢复：parked 暂停、3 次退避、诊断）。
- **无提醒停点架构**：移除 `turn-resident/reminder` 与 `turn-resident/decision`；有 owned live holds 且未 finish/wait → 静默 auto-park（`autoFinishWhenUndecided=true` + 可见纯文本 → `undecided-auto-finish`；`probe:cost-gate*` 例外仍 auto-park）；无 hold 可见纯文本 → `implicit-complete`；tool-only/空停点 → fail-open `no-visible-completion`；不合规 final → rejected 记录 + `finish-summary-rejected` fail-open；无 Review Packet 前置。
- **waitIntent 保留**：合成 `time-context`/`runtime-context`/instructions/插件通知不再清掉 timeout/deferred 等待（回归 `timeout-wait-time-context`）。
- **registerFinishGuard API**：`turnResident.registerFinishGuard(id, fn)` 在单次 finish 调用内、状态变更前运行同步/异步检查；拒绝返回普通工具结果 `{accepted:false, code, message}`；抛错 fail-open；dsh-agent-factory 0.0.8 已接入（agent-factory 负责 Review Packet/收口策略）。
- **设置页与组件行**：三张可展开卡片 + 始终开启徽标；host-only 行通过 `row-locale` 本地化；Timeline/ui-chat 行保留相对路径（DSH client-modules 不接受包子路径行）并显示原始路径；重建 client 隐藏 Timeline 行开关（0×0、不可聚焦）。
- **dsh-later 1.21.0 报告（Host 无需改动）**：长轮次打开期间待发定时提醒仍显示红色/已到期，因为 dsh-later 的忙时路径等待空闲、并在投递后才追加 `schedule/change dispatch`；本插件把 dsh-later 消息按真实人类输入处理。上游 PR #18 已提交（OPEN，未合入、未在已安装版验证）：dispatch 写盘补偿 + overdue 中性等待样式/文案，https://github.com/dsh-plugin-collection/dsh-later/pull/18。
- **工具指南**：`docs/TOOLS.md`（简体中文）与通用 `docs/templates/TOOLS_TEMPLATE.md`（不随 npm 打包）。
- **验证**：Host core 220/220 + final-exposure 24/24；UI 234/234；verify 22/22；watcher 143/143；配置/打包 26/26；plugin-list 8/8 PASS；joint smoke 22/22 + 22/22 PASS。真实 profile live v0.1.3：NOT_RUN。

## v0.1.2：模型决策停点提示、autoFinishWhenUndecided 设置、cost-gate auto-park、辅助自然结束（未发布；并入 v0.1.3）

- **有 hold 停点决策提示**：live holds 且无 finish/wait → 同 turn 一次隐藏中性 `turn-resident/decision` notice（`source.kind='turn-resident/decision'`、`form:'notice'`、`label:'stop-decision'`）；模型选择 finish（结束本轮、holds 保留）或 wait/继续；首停不自动 park/finish；每停点最多一次。
- **`autoFinishWhenUndecided`**（全局 volatile Config，默认 **false**；设置页第三开关）：忽略提示 + 纯文本停点 → false 自动 park；true → `undecided-auto-finish`（declared+sealed complete/source `undecided`，最后纯文本即 final，同 turn completed，holds 不取消）；status 暴露；不进静态 prompt/tools 前缀。
- **Cost-gate 例外**：`probe:cost-gate*` live 时跳过提示 auto-park 到低价（0 额外调用；设置 true 也不自动结束；显式 finish/natural-end 仍可结束）。
- **保留**：无 hold `implicit-complete`（不返回 ledgerDigest、不取消 holds）；显式 finish/gate/wait；辅助子句级 natural-end；静态中性 prompt `Ending decision`（marker v1）。
- **UI**：设置页第三开关（autoFinishWhenUndecided 默认 OFF，8 语言字典）+ 隐藏 decision notice；waiting 轮保持展开；client 更新、index/package 不变。
- **当时验证**：Host 204/204 + final-exposure 24/24；UI 229/229；配置/打包 26/26；plugin-list 8/8；joint smoke 22/22+22/22。最终 UI/verify 数值见 v0.1.3；真实 profile live：NOT_RUN。


## v0.1.1：dsh-bridge 跨会话 wake/hold、等待轮次保持展开（2026-12-23 已发布）

- **dsh-bridge async wake 源**：白名单加入 `'dsh-bridge'`；非 human/context/natural-end/goal/forced；不吞；保留 `kind`/`form`/`senderSessionId`/`senderRole`；Sub→Lead `kind:'dsh-bridge'`/`form:'relay'`；Lead→Sub `kind:'user'` 普通气泡（默认 trigger 映射未改）；standby/open 升级 `promote:dsh-bridge`，parked 同 turn steer。
- **`probe:dsh-bridge` owned hold + 可选 `turnResident.notifyHoldChanged(sessionId)`**：参与 wait 绑定与 30s recheck；holds-gone 同 turn 唤醒；notify 语义（parked live>0 不调模型；live=0 且无 awaitUser/timeout 同 turn 唤醒；awaitUser/timeout 仅清 boundSources；active wait 清/缩窄；未知/OFF/child/非 open/draining/finalizing/completed/global OFF 忽略；不开新 turn）。
- **UI waiting 修复**：`InternalRoundViews` 中 `running || waiting` 保持展开（仅 completed/interrupted 默认折叠；手动 toggle 尊重）；无空白间隙。
- **验证**：Host core 174/174 + final-exposure 24/24；独立 verify 20/20（t52 17 checks）；UI 223/223（theme 0.23.5）；watcher 全量 PASS；配置/打包 26/26。v0.1.1 真机：NOT_RUN（已 on-disk 安装；运行中进程待统一重启激活；上一发布 v0.1.0）。侧栏弹出调查：第三方 dsh-better-sidebar 0.36.0 默认（Settings → Side card 关闭），非本插件。可选 agent-identity v0.0.5 bubble 模式（Sub→Lead source `{kind:'user',form:'user'}`）按 human steer 同 turn 处理（无需改代码；默认推荐 dsh-bridge/relay；整句结束短语可能触发 natural-end；armed `/long-turn` 可能被消费）。


## v0.1.0：中间轮简洁阶段记录、最终仅当前长轮次、自然语言结束（2026-12-22 已发布）

- **中间轮**：静态 main prompt 引导简洁阶段记录（2–4 短点/1–3 句：做了什么/关键结果或决定/下一步），不复述早期轮次、不写迷你终报；仍用工具/genUI。
- **最终范围**：最终汇报/`ledgerDigest` 仅覆盖当前长轮次（`finish`/`status`/digest 增加 `scope`/`currentTurn`/`turn`/`omittedPriorTurns`），校验/提醒/DRAIN/USER_END 同步；不重复已完成长轮次。
- **自然语言结束**：resident open turn 中用户整句结束指令（结束本轮/可以结束了/收尾吧/到此为止、end this turn/stop here/wrap up/we're done 等；保守整句 + 负向守卫）→ 正常 completed（`user-natural-end`、`stopRequested:false`、`drainOutcome:null`，非 Stopped/drain）；隐藏注入 `turn-resident/user-end`（UI 隐藏）；同 turn 完成、无新 turn、保留用户气泡；standby/OFF/finalizing/draining 忽略；`/long-turn` 排除。
- **汇报风格**：默认不套“最终总结”/“Final Summary”固定标题；prompt 移除字面词；按用户语言/语气，有意义才加标题。
- **保留**：`/long-turn` 正常用户气泡与 busy 同 turn steer；无 compaction digest 自动注入；`ledgerDigest` 工具结果；历史 digest UI 隐藏；vendored Timeline 防护；主题 0.23.2–0.23.5（当前 0.23.5）。
- **验证**：Host core 154/154 + final-exposure 24/24；UI 217/217；watcher 全量 PASS（未变）；配置/打包 26/26；独立 verify 19/19（t51 21/21）；**真机 REAL PASS 33/33**（`100-v010-natural-end`：zh 负例/正例 + en `wrap up`、隐藏 notice、同 turn、非 Stopped/drain、无固定标题、0 新会话）；历史 v0.0.9 REAL 56/56；dsh-Go runtime NOT_RUN。


## v0.0.9：`/long-turn` 正常用户气泡与同 turn steer、移除 compaction digest 自动注入、ledgerDigest（2026-12-21 已发布）

- **`/long-turn <task>`** 改用 normal user source（`kind:'user', form:'user', turnResidentCommand:'long-turn'`），呈现为普通用户气泡，不再有“收到执行请求”合成触发条；长轮次 open/busy 时同 turn steer，idle 时起 forced turn；arm 语义不变。
- **移除 compaction digest 自动注入（Breaking）**：`compaction/*` 后不再注入 `[turn-resident compaction digest]` 用户/steer 消息，不新开 turn、不调用模型；checkpoint 被动持久化；历史 compaction digest 在 UI 归入 injected context 并隐藏。
- **工具结果 `ledgerDigest`**：`turn_resident_finish`/`turn_resident_status`/`turn_resident_wait` 结果附带模型可见 ledger 摘要（全部保留轮次、≤60 轮/~18k、含早期输出，超长截断输出尾部）用于早期轮次综合；新增 `compactionCount` 状态诊断，移除内部 `compactionPending`；其它契约（`turnResident/stop`、draining/drainOutcome/stopRequested）不变。
- **Timeline 防护不变**：vendored `@deepseek-ai/dsh-timeline` 0.3.0-rc.4（禁用 `timeline-experimental`、相对路径 `turn-resident-timeline`），parked 暂停 + 3 次有界退避 + finishKind/usage 诊断。
- **验证**：Host core 123/123 + final-exposure 24/24；独立 verify 18/18（t46 10/10、t50 12/12）；UI 211/211（theme 0.23.5；新增 `/long-turn` 用户气泡 suite 6 checks）；watcher 全量 PASS（未变）；配置/打包 26/26；**真实 profile live PASS 56/56**（slash 气泡/steer 19/19；10 分钟 parked 回归 25/25，parked 590.4s 全 delta=0、整轮 Timeline 1 次 active-setup 请求/0 fail；digest/no-compaction 12/12；0 新会话）。


## v0.0.8：lazy standby 晋升、静态 prompt、协议精简、优雅停止、checkpoint/compaction（已发布）

- **Lazy auto-promotion**：主代理 ON 新 turn 以原生 standby 启动（1 步直接回复；0 插件记录/checkpoint/提醒/额外模型调用）。仅 `/long-turn`、本轮拥有的异步 hold（job/子代理/watcher/sentinel）或 open turn 内人工 steer/排队/异步唤醒时升级为 resident；resident 沿用 finish-only 封口、3 次提醒与 3 次 final 后违规 fail-open。
- **静态 prompt/tools**：单一静态 `turn-resident:main-policy` section 与静态注册工具，每 turn 冻结（`promptActive` 于 turn/start 冻结；配置/toggle 下一 turn 生效）；无 v2/v3 双标记；promotion/drain/checkpoint/compaction 仅用运行期 `turn-resident/*` 消息。
- **协议精简（Breaking）**：移除 `turn_resident_report_submit`、`turn_resident_enable`、`turn_resident_disable`、manual resident 与旧 report 校验/最终报告记录；保留 `turn_resident_finish`（complete/gate + 纯文本最终总结）、`turn_resident_wait`、只读 `turn_resident_status`、`/long-turn`；`turn_resident_lead_decision` 移至独立 `subagent-protocol.js`。`subagentDecisionProtocol` 默认改为 **false**（仅 DSH 子代理/子会话；AgentTeams 不受影响）；`globalLongTurnEnabled` 保持 true；`turn-resident` patch row 仍不可带 `config:`。
- **优雅停止**：kernel patch 增加 `Agent.setStopHandler`/`forceCancel` 与 `Agent.cancel` pre-abort 拦截。resident（active/parked/finalizing）首停进入 `draining` → 注入纯文本收尾总结 → 以 `completed` + `drainOutcome:'summarized'` + `stopRequested:true` 结束；二次停止/force 立即强停（`forced`，interrupted/cancelled，无总结）；60s 单 timer/报错/违规调工具 fail-open 强停并保留宿主兜底摘要（`drainSummary` + plugin stop record；不能伪造 assistant 消息）。状态字段 `draining/drainRequestedAt/drainReason/gracefulStopAvailable/drainOutcome/stopRequested`；RPC `turnResident/stop {sessionId, mode:'graceful'|'force'}`；UI 显示 draining dock 提示并映射 Stopped。standby/OFF/child 原生直停。
- **Checkpoint / compaction**：原子、事件驱动的 `resident-checkpoint`（`$DSH_HOME/longer-turn/checkpoints/<sessionId>.json`：goal/rounds/outputs/holds/wait/stop/finish/ledgerLastSeq；parked 无 timer）。重启只读加载（不建 turn/不调模型），successor 首个真实 turn 注入一次恢复上下文。`compaction/*` 事件写 checkpoint 并注入一次 ledger/checkpoint digest；Host ledger/rounds 独立于模型可见 surface。
- **配置清理**：`scripts/profile-migrate.py` 检测顶层/insert/flow-style 的 `turn-resident` `config:`（只输出 key 名与行号，绝不出值），安全移除（仅 name+config 的顶层行整项移除；否则只去 config 块并保留其它键；不动 `turn-resident-ui-chat`），支持 `--check`、`--removed-backup`（600）、`--keep-config`；`scripts/install.sh` 断言 bundle row 无 config、home patch 只读告警、备份并清理 profile 残留；`scripts/test-profile-migrate.py` 覆盖检测/清理/备份/幂等。
- **Timeline 防护（内置 vendored 包）**：bundle 在 `payload/kernel/timeline-0.3.0-rc.4/` 内置已修补的 `@deepseek-ai/dsh-timeline` 0.3.0-rc.4（来源见该目录 README；`lib/client.js`、locale、icon、LICENSE 为官方原件）。bundle patch 禁用官方 `timeline-experimental` 行，并用相对路径 `./payload/kernel/timeline-0.3.0-rc.4/lib/index.js` 挂载 `turn-resident-timeline`，使 client-modules 从最近 package.json 识别 `@deepseek-ai/dsh-timeline` 并加载其 client。修补后的 `lib/index.js` 在 parked 时暂停 Timeline 调度，摘要失败最多 3 次指数退避重试（1/2/4 分钟），错误附带 `finishKind`/`usage`/`maxTokens`/`bytes` 诊断。`dsh-longer-turn` 需排在 `dsh.profile.bundles` 中 `@deepseek-ai/dsh-timeline` 之后，disable 行才生效。
- **验证（冻结 hashes 最终矩阵）**：Host core 105/105 verify + final-exposure 24/24；独立 verify 17/17（含 30h 虚拟时钟 t49 13/13）；UI 205/205；watcher 全量 PASS（73/73、61/61、12/12、10/10、143/143）。**真实 profile / 本地实时 `dsh web`（real profile live）验收：PASS 56/56**（Timeline 11/11、short QA 11/11、drain 25/25、settings 9/9）；dsh-Go runtime NOT_RUN。已知限制：宿主兜底摘要不能伪造 assistant 消息（dsh-Go 可能只见 Stopped）；compaction 可能使早期 round 细节离开模型可见面；AgentTeams 成员工具 schema 不暴露 `lead_decision`（协议提示写 when available）；v0.0.7 的 UI/主题限制沿用。

- **t131 hotfix**：context 类注入（agent-instructions/time-context/dsh-mnemon）不再误 promote standby；首停 drain 不再被 in-flight 工具误判；stopped-turn 的 holds 通过 kernel `Agent.setWakeGate` + retiredHolds 不再开新 turn；Host core **105/105** verify + **24/24** final-exposure。


## v0.0.7：主代理 finish-only 生命周期、设置页、子代理协议（2026-12-20 已发布）

- **仅主代理/root 会话**：子代理/子会话（`origin:'subagent'`、`delegationDepth>0` 或 parentSession 链；AgentTeams 成员属子会话）不进入主代理 auto/forced/resident/finish-only 生命周期：status 为 `mainSession:false`/`effectiveEnabled:false`/`mode:'off'`，enable 与 `/long-turn` 被拒绝；只运行原生 turn 并在协议开启时接收子代理决策协议提示。主代理等待仍把 live 子会话计为 owned hold。
- **Host 配置/设置页**（entry id `turn-resident`）：`globalLongTurnEnabled`（默认 true，volatile）与 `subagentDecisionProtocol`（默认 true，volatile）；`settings.configure({auto:false})` 让 `plugins.bundle.config` 成为唯一设置面。全局 OFF 为 master gate：所有主代理会话挂起（`mode:'off'`、`lastExit:'global-disabled'`），parked turn fail-open 并原生结束，不杀 live holds，enable/`/long-turn` 被拒绝；ON 只恢复被全局门挂起的会话（`mode:'auto'`、`phase:'armed'`），保留会话级 opt-out，不复活已 fail-open 结束的 turn。`subagentDecisionProtocol` OFF 时移除子会话提示，`turn_resident_lead_decision` 返回 `{delivered:false, reason:'disabled'}`。**不要给 `turn-resident` 行配置 `config:`**，默认值来自 schema。旧 profile 的残留 config 会被 `scripts/install.sh` 检测、备份并安全清理（`scripts/profile-migrate.py --check` 只读报告；home patch 仅告警）。
- **主代理 ON/auto/forced 的 finish-only 生命周期**：普通无工具停点不再结束 turn。`agent/turn-stopping` 顺序：显式 wait 意图 → owned live holds 等待/park → 排队真实输入待处理 → 零 hold 且未 finish 时注入同 turn 提醒（`turn-resident/reminder`，label `finish-required`）并累计连续提醒；3 次后下一次未 finish 停点 fail-open（`finish-reminder-limit`）。`turn_resident_finish({outcome:'complete'|'gate', detach?, reason?, summary?})` 进入 `phase:'finalizing'`；auto/forced 接受下一纯文本无工具调用总结，封口并记录 finish `phase:'sealed'`。finish 后调用工具或缺少可见总结会被拒绝（`tool-calls-after-finish`/`missing-summary`/`summary-not-visible`/`tool-calls-in-summary`）并退回提醒，超过 3 次拒绝 fail-open（`finish-summary-rejected-limit`）。`detach` 只忽略剩余 holds。手动 resident 保留现有两步式 `turn_resident_report_submit` + ledger 协议。Status 增加 `finishOutcome`、`finishDeclaredAt`、`finishDetached`、`finishReminderCount`（旧 `finishDetach` 别名保留）。
- **重大闸门**：初始重大闸门可用官方 `ask_user_question` 卡片，回答后继续同一长轮次；执行中重大闸门用 `outcome:'gate'` 结束本轮并在最终总结说明闸门、选项、推荐与已做小决策；用户回复后开启下一个长轮次。不使用/不注册 `/goal`。
- **系统提示**：主轮次 round-report section 保留 v2 实质简要/保留工具富输出/综合全部内部轮次要求，并新增 `[turn-resident finish-only-lifecycle:v3]` 指引（显式 finish-only、complete/gate、纯文本最终总结、初始 ask 闸门、不使用 `/goal`、要求子代理遵循协议）。独立 `turn-resident:subagent-decision-protocol` section 仅在子会话且全局/协议开启时注入：小决策本地决定并记录选项/选择/理由，不逐问题/逐状态 ping，仅重大闸门发送一条 `[NEED_LEAD_DECISION]` 批量消息，否则最终一次性交接。
- **lead-decision 工具** `turn_resident_lead_decision({context, options?, recommendation?, smallDecisions?, reason?})`：仅子会话；沿 parentSession 链找最近主代理；无父/父非 live 返回 `{delivered:false, reason:'no-parent'|'parent-not-live'}`；构造含 `[NEED_LEAD_DECISION]` 的批量消息，source `{kind:'turn-resident-lead-decision', form:'relay', batch:true}`；父主代理 open turn 用 `steer`（同 turn 下一步，parked 时也可），空闲用 `followup`。
- **验证**：UI **195/195**、Host **595/595**（report-structure 31/31）、watcher **142/142**；真实 profile live 验收 **70/70**（finish-only complete/gate、3 次提醒 fail-open、gate→新 turn finish(complete)、v3 提示 primary+v2+v3 恰好一次/稳定/不泄漏、真实 AgentTeams 子会话协议、UI 回归 12/12）与真实设置页验收 **18/18**（global OFF 持久 + composer 禁用、ON 恢复、subagent 协议 OFF/ON 持久；最终两开关恢复 ON；console 干净），均复用同一既有会话、无新会话。v0.0.7 为最新发布，v0.0.6 为前一发布。
- **未真机项（由离线/core/fixtures 覆盖，不是产品失败）**：全局 OFF 时 `/long-turn` 拒绝；protocol OFF 的真实子会话提示；AgentTeams 成员工具 schema 不暴露 `turn_resident_lead_decision`（成员用自身消息工具；提示写 when available + 批量 `[NEED_LEAD_DECISION]`，普通子会话工具/core 已 headless 验证）；初始 `ask_user_question` live（core fixtures）。已知限制：gate/简洁度由模型遵循（无结构化分类器）；英文提示；ON→OFF→ON 历史保留已 admission 的 system 消息；pendingForcedHint arm 边缘；提醒/final 拒绝上限 3 fail-open；全局 OFF 在飞 turn 不复活；UI 限制（跑马灯单次、column 框 shadow 验证/真实 profile flat、整计数 roll、初始瞬态）。


## v0.0.6：简要轮次报告风格 v2（2026-12-19 已发布）

- 仅 Host 的动态系统提示词 section `turn-resident:round-report-style`：主标记 `[turn-resident round-report-style]` 与 v2 标记 `[turn-resident round-report-style:v2]`（order `PLAN_POLICY + 10`，常量文本，经 `ctx.inject(['systemPrompt'])` 注册并按步求值）。
- 中间/内部轮次可见回复应为有实质内容的阶段报告——几句话或 3–5 条简洁要点，覆盖做了什么、关键结果/发现/决定、重要产出、下一步/阻塞——不是一句空泛短句，也不是完整最终方案/交付物；工具与富输出（genUI 卡片、表格）仍允许且鼓励使用，只约束可见正文篇幅。
- 结束时的最终报告综合全部内部轮次，给出完整、自包含的用户报告（完整结果、细节、交付物与未决事项），不是仅重复最后中间轮或指回前面轮次。
- 对 auto/ON、manual resident 与 `/long-turn` 强制轮生效（OFF 强制轮第一步经 pending hint），普通 OFF 轮不出现；恰好出现一次且 prompt 长度稳定；不新增用户可见消息、tool 结果、会话记录或模型调用。由模型遵循（非结构化拒绝）；两步式报告校验/ledger 覆盖不变。
- UI、kernel、watcher 保持 v0.0.5.1 不变。离线：Host 564/564、UI 186/186、watcher 142/142。真实 profile live t106 验收在复用既有会话（无新会话）上 **39/39 PASS**：system prompt 标记恰好一次/长度稳定、单 turn 含 2 次 job 唤醒、2 个内部轮次——阶段报告（310 字符/3 要点 + ```dsh-ui 2 行状态表，genUI count 2、outputLen 1755）与最终综合（1179 字符，覆盖两个阶段结果），工具 bash/validate_dsh_ui/skill(genui)，无意外错误。首跑（turn 6）仅因 prompt 允许阻塞 `job_output(wait:true)` 无中间文本；turn 7 通过。已知限制：简洁/综合由模型遵循、英文指引、ON→OFF→ON 历史 system message 保留、pending-forced-hint arm 边缘。v0.0.5.1 为前一发布（不重写；v0.0.5 为更早发布）；v0.0.6 当时为最新发布。


## v0.0.5.1：视觉对齐、运行中轮次自动展开、头部跑马灯（2026-12-19 已发布）

- 全面对齐主题视觉：14px/500 纯文字轮次头部 + tabular 数字；flat/column 自适应过程框；官方外层状态行（左 label、右 chevron、无自造 dot）配主题等待/运行色与 sweep/shimmer；累计统计降权为开关旁脚注（`Output` 留在累计统计）；390px 适配、暗色层次与 forced-plain 不可点击静态 header。
- 运行中的内部轮次自动展开事件列表，结束后自动折叠，下一个运行轮次再次展开；已完成轮次默认收起；手动展开、外层收起与节点身份保持不变。
- 溢出来源/触发文本使用单次 hover/focus 跑马灯（静止省略号，平滑展示隐藏后半段，尊重 reduced-motion），右侧时间/状态/时长列保持对齐；移除事件间分隔线，所有事件行统一全宽 box model。
- 动效对齐：120ms 反馈、3s title-shine、1.2s waiting breathe、0.16s count roll、sweep/shimmer、hover/focus 与 fade mask 对齐主题 timing/keyframes 与 reduced-motion。
- 真实 DSH 运行中轮次归属修复（t101）：step 开始注入的非 trigger context 仅在节点级排除（不再作为 group anchor）；group 归属按真实过程内容决定，round-events 模式过滤非 trigger context 成员、空组不渲染；运行中事件留在 round block 内，无原生 step-process 泄漏，完成态折叠保持（新增 `suite-live-context-group` 5 项）。
- 仅 UI 补丁与发布验证：Host（`ecd3ba4a…`）、kernel、watcher 保持 v0.0.5 不变，不包含 v0.0.6 round-report-style prompt。离线 UI 186/186、Host 550/550、watcher 142/142。真实 profile live 同会话复验（t103）在已安装 v0.0.5.1 上 27/27 通过（运行中事件在 round block 内、outsideCount=0、无原生 step-process 泄漏、稳态 5/5 干净、完成后自动折叠且行保留；t100 首跑 19/21 暴露的泄漏由 t101 修复）。已知限制：A10 count roll 为整计数滚动、跑马灯单次滚动、column 框在 shadow 下验证（真实 profile 为 flat）、轻微瞬时——约前 3 帧可能短暂有 2 条 context 行在外后收敛。v0.0.5 为前一发布（不重写）；v0.0.5.1 当时为最新发布。


## v0.0.5：内联开关、按会话即时 OFF/ON、逐事件轮次

- **外层交互行位于最终报告上方**：每个 turn 只有一个外层开关簇，位于所有内部轮次之后、最终报告之前（不再出现在轮次中间）；点击后向上展开，轮次保持时间顺序；收起时只留开关行与最终报告。
- **轮次事件默认收起**：轮次默认显示单行标题；点击标题才展开有界滚动事件列表；轮次可见输出保持可见。页脚/重复统计/末尾简报已移除；标题顺序为 标题 → 事件指示 → 触发 → 时间 → 状态 → 时长。
- **OFF 主题原生一致**：关闭后不渲染常驻节点；原生过程组保留主题滚动框与逐事件行。
- **`/long-turn` 命令**：`/long-turn <task>` 或 `/long-turn` armed 下一条消息，通过按 turn 持久化的 force 记录强制该轮长轮次（UI 开关 OFF 也可生效、幂等、不改持久开关、不跨会话）；Host 通过 `ctx.commands.register` 注册，handler 不把命令行发给模型。

- 会话级开关改名 **长轮次模式**（英文 Long-turn mode），移到官方输入框底部控制行、紧邻模型/状态统计左侧，使用正常 flex 流；在 1440/1280/390 与默认/`dsh-claude-style` 双主题下零重叠。
- 关闭开关后立即把该会话**所有**轮次（包含已渲染历史）恢复为原生 DSH / 主题呈现，无需刷新；再次开启立即恢复长轮次呈现；其它会话不受影响；持久化 `plugin:turn-resident/setting` 记录仍为真源（默认开启）。
- 每个内部轮次按思考/工具/记录逐事件显示原生行（默认收起在轮次标题后，展开后逐事件显示），轮次事件指示位于轮次标题与触发指令之间；每轮全部事件共用一个有界滚动框与渐变遮罩，可见 assistant 输出留在框外（每轮统计页脚已移除）。
- 初始加载后 2.5s 状态轮询只更新 `mode`/`pendingHolds`/`turnAuto`，绝不覆盖用户刚提交的 OFF/ON（权威：`setEnabled` 结果与 setting 事件），标签页隐藏时暂停轮询。无合格报告的停止/失败/auto 轮次没有伪造最终答案：手动折叠外层时最后一条 assistant 输出随过程一起隐藏（产品决定已文档化）。
- 外层展开/收纳把统计行（现为 clip wrapper `[data-resident-stats="true"]`，内部 `.statsRow`）与轮次块放入同一 200ms ease-out 时钟，不再有 50ms delay（原生行不变，尊重 reduced motion）；外层按钮带 `data-turn-trigger`（主题私有依赖：`dsh-claude-style` 0.23.4 的 `[data-turn-process], [data-turn-trigger]` 守卫），避开通用折叠拦截。最终主题基准：final-answer 最大单帧位移展开 80.6→35.3px / 收纳 52.0→35.4px；正常帧最大 13.4–13.5%/帧（双主题，与主题原生 step-process 13.4–13.6% 对齐）；动效窗口 367→183ms，最差帧 16.8ms，>20ms 帧 0，TaskDuration 124.3→112.1ms；`clickMs` 原始中位数（展开/收纳，含 Playwright 开销，非帧指标）：before-theme 78/40ms、after-theme 68/78ms、after-default 58/73ms。`flow-motion` 混合 closing+revealing 批次 TDZ 已修复，双主题 rapid-toggle 回归（70ms 中断+4×55ms）通过。
- auto sentinel 投递门控：打包新增 `watcher/plugin/resident-gate.js`，`isResident` 接受 `auto`/`resident`（拒绝 OFF），sentinel 触发可投递唤醒；旧 auto 12h 长测因 ~5h sentinel 未送达作废，短 auto smoke 已通过，最终 1 小时多事件 auto 运行包含同 turn 两次 sentinel 唤醒。
- AgentTeams auto 长轮次 hold 修复：空 pre-step decision（被 AgentTeams mailbox admission 过滤的冗余 `subagent-settled` 通知）现在会重新执行 stop/hold 边界——仍有 hold 则再次 park、同 turn 消费 `followup`/`nextTurn`、正常 claim 新 `nextStep` 消息；仅无 holds 时 auto `turn/end`（Host 550/550；真实 profile live 多成员窗口通过 7/7，含最终部署后 captain turn 的 6 次同 turn 完成通知与结束时 4 个成员 idle）。
- 纯回答的 auto/forced 轮始终算作过程容器（无原生 turn-process 泄漏/重复 Completed）；无成员轮次在开关前生成仅标题轮次块；`suite-plain-long-turn`（4 项），UI 160/160。
- 长轮次生命周期：每个停点由模型声明完成/等待/继续意图；auto 默认只等待本轮拥有且仍 live 的 holds（无关历史 hold 忽略）；`turn_resident_wait` 绑定 live 源/`awaitUser`/一次性 `timeoutMs`，无唤醒路径会被拒绝；`turn_resident_finish({detach:true})` 可在有 hold 时显式完成且不杀 holds；park 空唤醒与 all-gone/超时/丢失 holds 注入同 turn synthetic 系统步骤；连续空唤醒 >3 次 fail-open；不设任意短墙钟上限。等待状态/源/截止时间经 RPC、持久记录与外层 waiting UI 暴露；synthetic 触发显示可读标签（`系统[等待源结束]` 等）。离线覆盖 Host 550/550、UI 160/160。
- DSH pin 保持 0.3.0-rc.4，两步式 dsh-Go 最终报告与 v0.0.3 行为不变。**v0.0.5 已发布并验证：** 离线检查 UI 160/160、Host 550/550、watcher 142/142、Plugins 8/8、joint smoke 22/22+22/22。最终构建真实 profile live 验收：watcher-min 123/123、job 133/133、`/long-turn` OFF+ON 13/13、lifecycle 5/5（await-user、timeout、finish-detach、no-source、unrelated-hold）、1 小时多事件 auto 11/11（10:11:15–11:14:08 CST，3,773s 单 turn，6 次唤醒 = 4 job + 2 sentinel，5 次 adapter 请求，0 次 idle 请求，合格最终报告）、AgentTeams `--members` turn 114 7/7 与最终部署后 captain turn 118 7/7（6 次完成通知作为同 turn 内部步骤，结束时 4 个成员均 idle）。已知限制：实时 lifecycle 运行中 all-gone live 路径为 NOT_RUN（现场 harness 缺少 silent-disappear 源）；其语义由 headless Host 550/550 与 lifecycle self-test 覆盖；其余 lifecycle 路径均已真机验证。开关 ON 时所有轮次逐事件显示；停止/失败轮次可手动折叠；开关 ON 时 Host 运行 auto 模式，pending holds 来自 job/子代理/watcher/`SentinelCompat.pendingFor`，无 hold 时原生结束。


## v0.0.3：外层任务容器、统计、滚动与会话开关

- 每个符合条件的 turn 有可点击的任务容器头部，显示真实状态（运行中/等待中/已完成/失败/已停止）与来自 `turn/start`/`turn/end` 事件的总耗时；收起时头部仍可见，最终报告、人工消息与停止/错误/降级提示保持在外层之外。
- 过程顶部累计统计与每个内部轮次底部统计使用统一口径，来自真实 session/ledger 记录：`rounds`、`thinking`、`output`、`tool` 调用与 `record` 条目。每条记录只归属一个轮次，外层累计等于各轮之和。
- 每个内部轮次的过程体有最大高度上限、独立滚动条与上下渐变遮罩。折叠轮次只折叠思考/工具/过程行；该轮可见的 assistant 输出文本与页脚统计保持可见。只有外层折叠才隐藏全部过程。
- 输入框下方右对齐的会话级开关只控制当前会话的本插件功能；默认开启，持久化为 session log 的 `plugin:turn-resident/setting` 记录，按会话独立并在刷新、切换会话与宿主重启后保持。开启不会自动进入常驻模式；关闭为 fail-open（parked turn 按原生方式关闭，后续常驻/watcher/sentinel 处理被拒绝或忽略，原生 DSH 不受影响）。
- 移除用户提示词左侧与收起后的过程/状态行和最终报告之间的装饰竖线。


## 兼容与回滚

钉住 DSH 0.4.0-rc.2 与重建的 `@deepseek-ai/dsh-client-ui-chat` 0.4.0-rc.2。安装脚本会备份 profile 清单与补丁，回滚时恢复备份并移除暂存包。真实 profile 的变更通过 DSH 的 profile reload/HMR 生效；未开启 HMR 时重启生效。
