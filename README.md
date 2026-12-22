[简体中文](README.md) | [English](README.en.md)

# DSH Longer Turn（长任务常驻）

为 DeepSeek Harness（DSH 0.3.0-rc.4）提供事件驱动的长轮次常驻与可折叠任务容器呈现。

> **当前版本：v0.1.0**（12-22）。版本说明见 [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases) 与 [`docs/releases/v0.1.0.md`](docs/releases/v0.1.0.md)。

## 速览

| 项目 | 值 |
| --- | --- |
| DSH 基线 | **0.3.0-rc.4**；补丁官方包：`@deepseek-ai/dsh-agent-loop`、`@deepseek-ai/dsh-client-ui-chat`、`@deepseek-ai/dsh-timeline` |
| 侵入级别 | 最小内核补丁 + Host 插件 + 重建 `ui-chat` + 内置修补 Timeline；只写 profile 依赖/bundles/软链/小段 patch；**不改全局 DSH** |
| 隔离试用 | `bash scripts/install.sh --dsh-home /tmp/dsh-longer-turn-home --profile web --fresh-profile --shadow /tmp/dsh-longer-turn-shadow --with-theme` |
| 可逆性 | 安装前备份 profile；`rollback.sh --allow-real-profile` 回滚活动安装 |

## Before / After

| 维度 | Before（原生 DSH） | After（本插件） |
| --- | --- | --- |
| turn 组织 | 外部消息到达时当前 turn 往往已结束，长任务被切成多个 turn | 同一目标的外部事件收进同一外层长轮次的内部轮次（round） |
| 过程呈现 | 过程分散、各自折叠 | 外层容器统一收纳；内部轮次可展开，完成后收起留报告 |
| 完成边界 | 模型停下即结束 | resident 由 `finish`（complete/gate）+ 纯文本总结结束；standby 原生结束 |
| 关闭/卸载后 | 原生行为 | 恢复原生；不改写会话日志 |

## 核心能力与边界

**能力（v0.1.0）**
- **Lazy standby 与 `/long-turn`**：主代理 ON 新 turn 先 standby，普通回复原生 1 步结束；仅 `/long-turn`、本轮异步 hold（子代理/job/watcher/sentinel）或人工注入升级 resident。`/long-turn <task>` 为 normal user source 的普通用户气泡（无“收到执行请求”）；运行中同 turn steer，空闲 forced turn；arm 不变。
- **中间轮阶段记录 + 最终仅本长轮次**：内部轮次可见回复为 2–4 短点/1–3 句（做了什么/关键结果/下一步；不复述早期轮次、不写迷你终报；仍用工具/genUI）；最终只综合**当前长轮次**轮次/结果/交付/未决，不重复已完成长轮次；`ledgerDigest` 按当前 turn 过滤（scope/turn 字段），finish/校验/提醒/DRAIN/USER_END 同步。
- **显式完成、自然语言结束与汇报风格**：resident 用 `turn_resident_finish`（`complete`/`gate`）+ 纯文本终报；3 次提醒/final 后 3 次违规 fail-open。resident open turn 中用户整句结束指令（结束本轮/可以结束了/收尾吧/到此为止、end this turn/stop here/wrap up/we're done 等；保守整句 + 负向守卫）→ 正常 completed（`user-natural-end`、`stopRequested:false`、`drainOutcome:null`，非 Stopped/drain）；隐藏 notice `turn-resident/user-end` 不作触发显示；同 turn 完成、无新 turn、保留用户气泡；standby/OFF/finalizing/draining 忽略，`/long-turn` 排除。默认不套“最终总结”/“Final Summary”固定标题；按用户语言/语气，有意义才加标题。
- **优雅停止 / 持久化 / Timeline**：首停 `draining` + 收尾总结，二次/force 强停，60s/报错/违规 fail-open + 宿主兜底摘要；UI 提示与 Stopped；standby/OFF/child 原生直停。持久化 checkpoint、parked 无 timer、重启注入恢复；compaction 不再自动注入 digest，综合靠 `finish`/`status`/`wait` 的 `ledgerDigest`（≤60 轮/~18k、含早期输出），历史 digest UI 隐藏；Timeline 防护内置（parked 暂停、3 次退避、`finishKind`/`usage`）。
- **UI 与协议**：逐事件折叠、运行中展开、完成收起、不卸载节点、OFF 原生；保留 `finish`/`wait`/`status`/`/long-turn`；`lead_decision` 独立、`subagentDecisionProtocol` 默认 **OFF**；prompt/tools 冻结。

**边界与范围声明**
- 聚焦于**降低阅读/回看成本、改善主代理工作流**；提供开关由用户选择。**不声明**提升完成率/交付质量/省钱。
- 仅主代理/root 启用主轮次；子代理/子会话（`origin:'subagent'`、`delegationDepth>0`、parentSession；AgentTeams 成员）仅普通 turn 与可选协议指引。
- OFF/未启用、全局 OFF 保持原生；全局 OFF 为 master gate（fail-open、`/long-turn` 拒绝、不杀 holds）。
- **Breaking（相对 v0.0.7）**：旧 manual 工具/协议移除；`subagentDecisionProtocol` 默认 ON→OFF；旧 profile/home patch 的 `turn-resident` 残留 `config:` 需清理（安装器备份并清理 profile 残留；home patch 只读警告）。

## 快速开始

前置：DSH **0.3.0-rc.4**、Node.js ≥ 20、Python 3、`patch`。可选：`dsh-claude-style` 0.23.2–0.23.5。

### 1. 先在隔离环境试用

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn
bash scripts/install.sh \
  --dsh-home /tmp/dsh-longer-turn-home --profile web \
  --fresh-profile --shadow /tmp/dsh-longer-turn-shadow --with-theme
```

`--shadow` 生成一次性 UI 运行时，`--fresh-profile` 用最小 profile；**不碰真实 `~/.dsh`**。

### 2. 真实安装

> [!IMPORTANT]
> 真实安装会写入 `~/.dsh/profiles/web` 并可能触发热重载、中断进行中的 turn。先备份、确认无活跃长任务，仅在用户批准后传 `--allow-real-profile`。安装器不改全局 DSH；重启 `dsh web` 由用户/宿主执行。v0.1.0 含 Host/UI 变更，升级必须重跑安装器（UI 重建）。

```bash
cd dsh-longer-turn
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --allow-real-profile
# 然后在宿主终端重启 dsh web 并刷新浏览器
```

### 3. 日常使用与默认值

正常派发任务（standby 零开销）；强制长轮次用 `/long-turn <task>`；resident 完成时调用 `turn_resident_finish` 并输出纯文本终报。设置页：Plugins → **Longer Turn (dsh-longer-turn)**。

| 组件 / 入口 | 默认（v0.1.0） | 作用域 | 关闭 / 例外效果 |
| --- | --- | --- | --- |
| 全局长轮次 `globalLongTurnEnabled` | ON | 所有主代理 | master gate：禁用/fail-open；`/long-turn` 拒绝；ON 恢复（保留会话 opt-out） |
| 会话开关 | ON | 单个会话 | 立即回退原生；持久化；不影响其它会话 |
| 子代理协议 `subagentDecisionProtocol` | **OFF** | 仅 DSH 子代理 | OFF 不注入提示、`lead_decision` disabled；不影响 AgentTeams |
| `/long-turn` | 命令 | 单轮强制 | 正常 user 气泡；busy 同 turn steer，idle 起 forced turn；不改持久开关/不跨会话；全局 OFF 拒绝 |
| `turn_resident_finish` | 工具 | resident 主代理 | `complete`/`gate` + 纯文本最终总结；`detach` 只忽略 holds |
| 手动 resident（v0.0.7） | — | — | **v0.0.8 已移除** `report_submit`/`enable`/`disable` 与 manual 协议 |

## 回滚 / 卸载

> [!WARNING]
> 回滚前先停止活跃长任务。不要用 Plugins 卸载按钮替代 `scripts/rollback.sh`（包管理器卸载不会恢复安装备份）。回滚仅针对当前活动安装，不恢复非安装器写入/后续手工修改；客户端资源或 profile 变更需重启/刷新。

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` 恢复备份 profile、删除软链/shadow 运行时与 `~/.dsh/longer-turn`；回滚后重启 `dsh web`。

## <details><summary>工作原理与兼容矩阵</summary>

### 架构

DSH 0.3.0-rc.4 无公开扩展点能停驻 turn 或改变整轮折叠。bundle 含：**最小内核补丁**（`agent-loop` parked、`setStopHandler`/`forceCancel`、`setWakeGate`）、**Host 插件**（`turn-resident` + `subagent-protocol.js` + `turn-watcher`）、**重建 `ui-chat`** 与**内置修补 `@deepseek-ai/dsh-timeline`**（`turn-resident-timeline` 替换 `timeline-experimental`：parked 暂停报告、3 次退避、`finishKind`/`usage`）。安装器暂存 bundle 到 `$DSH_HOME/longer-turn/plugin/dsh-longer-turn` 并建软链/加入 `dsh.profile.bundles`；patch 替换 `agent-loop`/`ui-chat`。**不要给 `turn-resident` row 加 `config:`**（`install.sh`/`profile-migrate.py --check` 清理 profile 残留；home patch 只读告警）。parked 不跨重启：checkpoint 只读加载并注入恢复上下文。

### 兼容矩阵

| 项目 | 支持 / 验证状态 |
| --- | --- |
| DSH | **0.3.0-rc.4**（`agent-loop`、`ui-chat` 0.3.0-rc.4）；其它版本未验证 |
| 可选主题/集成 | `dsh-claude-style` **0.23.2–0.23.5**（0.23.5 当前环境；未安装回退宿主令牌；0.23.3–0.23.5 Plugins 开关可能触发主题 `pageerror`）；`@changfenhuang/dsh-genui` 0.18.2；dsh-Go 最终报告外露（仅行为兼容） |
| 运行时/安装 | Node.js ≥ 20；Python 3；`--shadow`/`--fresh-profile` 隔离；真实 profile 需 `--allow-real-profile` |
| 不支持 | 非 0.3.0-rc.4 DSH；`dsh-sentinel` 0.16/0.17 之外；无主题时无主题化外观 |


</details>

## 已知限制与未真机项

### 已知限制

- 锁定 DSH 0.3.0-rc.4；升级需重生成补丁/UI。Standby 任务不启用 finish/提醒。
- 中间轮长度/阶段风格为 prompt 引导（非硬 token 上限）；自然结束为保守整句中英模式（含负向守卫），未列措辞由模型按 prompt 判断；最终范围依赖当前 turn `ledgerDigest`（≤60 轮/~18k，尾部截断）。
- Graceful draining 60s/报错/违规 fail-open 强停；宿主兜底摘要不能伪造 assistant 消息（dsh-Go 可能只见 Stopped）。
- Compaction：不再自动注入 digest/用户消息；历史 digest UI 隐藏；重启恢复注入新 turn。完成/闸门由模型遵循 prompt；3 次提醒/final 后 3 次违规 fail-open；prompt/tools 每 turn 冻结。
- `subagentDecisionProtocol` 默认 OFF、仅 DSH 子代理；AgentTeams schema 不暴露 `lead_decision`。
- UI/主题：跑马灯单次、column 框 shadow 验证、计数 roll；Sodium pageerror；Plugins 显示本机路径。
- 旧 profile/home patch 残留 `turn-resident` `config:` 会使设置页保存失败；安装器只清理 profile 残留并只读告警 home patch。

### 真机验收

- **v0.1.0（已发布）**：real profile live **PASS 33/33**：zh 负例保持打开；zh「结束本轮」→ 普通用户气泡、隐藏 `user-end` 不渲染、finish `user-natural-end` + sealed complete、同 turn completed、**非 Stopped/drain**、final 241 chars 自然开头、job settle 无新 turn；en `wrap up` 同理。离线 verify **19/19**。
- **v0.0.9**：REAL 56/56（slash 19/19、10 分钟 parked 25/25、digest 12/12）。

### 未真机项（如实标注，不宣称已验证）

- **dsh-Go runtime：NOT_RUN**（仅结构断言/离线）；上游 sentinel vitest、付费模型长任务：NOT_RUN。
- 全局 OFF `/long-turn`、协议 OFF 子会话、`ask_user_question`、checkpoint 重启、真实 compaction：离线覆盖，未单独真机。
- Timeline 整轮 1 次 active setup（parked 0）；98/100 attempts 1–3 为 harness 计时/断言问题（非产品）；natural-end 后 in-flight tool 被拒一次为设计内修订（同 turn）。

### 权限与安全边界

- 真实 `~/.dsh` 写入/安装/升级与 `dsh web` 重启须用户批准；脚本默认只操作隔离目标。
- 公共树不含本机路径/凭据/session UUID/内部证据路径；已发布历史/tags/releases 不改写。

## 许可证与致谢

项目代码：[MIT](LICENSE)。第三方声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。

WebUI 版式、文案与折叠约定参考 DSH 官方 turn-process 视图及 `dsh-claude-style` 0.23.2–0.23.5（MIT，Copyright (c) 2026 Nwflower）的交互语言，并使用其公开 `--dsh-claude-*` CSS 属性；未拷贝或再分发源码/样式表，Sodium（PolyForm Shield）与字体/美术资源未使用。详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。
