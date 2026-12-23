[简体中文](README.md) | [English](README.en.md)

# DSH Longer Turn（长任务常驻）

为 DeepSeek Harness（DSH 0.3.0-rc.4）提供事件驱动的长轮次常驻与可折叠任务容器呈现。

> **当前发布版本：v0.1.1**（2026-12-23；上一版本 v0.1.0）。版本说明见 [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases) 与 [`docs/releases/v0.1.1.md`](docs/releases/v0.1.1.md)。

## 速览

| 项目 | 值 |
| --- | --- |
| DSH 基线 | **0.3.0-rc.4**；补丁官方包：`@deepseek-ai/dsh-agent-loop`、`@deepseek-ai/dsh-client-ui-chat`、`@deepseek-ai/dsh-timeline` |
| 侵入级别 | 最小内核补丁 + Host 插件 + 重建 `ui-chat` + 内置修补 Timeline；只写 profile 依赖/bundles/软链/小段 patch |
| 隔离试用 | `bash scripts/install.sh --dsh-home /tmp/dsh-longer-turn-home --profile web --fresh-profile --shadow /tmp/dsh-longer-turn-shadow --with-theme` |
| 可逆性 | 安装前备份 profile；`rollback.sh --allow-real-profile` 回滚活动安装 |

## Before / After

| 维度 | Before（原生 DSH） | After（本插件） |
| --- | --- | --- |
| turn 组织 | 外部消息到达时 turn 往往已结束，长任务被切成多个 turn | 同一目标的外部事件收进同一长轮次的内部轮次 |
| 过程呈现 | 过程分散、各自折叠 | 外层容器统一收纳；内部轮次可展开，完成后收起留报告 |
| 完成边界 | 模型停下即结束 | resident 由 `finish` + 纯文本总结结束；standby 原生结束 |

## 核心能力与边界

**能力**
- **Lazy standby 与 `/long-turn`**：主代理 ON 新 turn 先 standby，普通回复原生 1 步结束；仅 `/long-turn`、本轮异步 hold（子代理/job/watcher/sentinel/dsh-bridge）或人工注入升级 resident。`/long-turn <task>` 为 normal user source 普通气泡；运行中同 turn steer，空闲 forced turn。
- **中间轮阶段记录 + 最终仅本长轮次**：内部轮次可见回复 2–4 短点/1–3 句（做了什么/结果/下一步；不复述早期、不写迷你终报）；最终只综合**当前长轮次**；`ledgerDigest` 按当前 turn 过滤（scope/turn），finish/校验/提醒/DRAIN/USER_END 同步。
- **显式完成 / 自然结束 / 汇报风格**：`turn_resident_finish`（`complete`/`gate`）+ 纯文本终报；3 次提醒/final 后 3 次违规 fail-open。resident open turn 中用户整句结束指令（结束本轮/收尾吧/到此为止、end this turn/wrap up/we're done；负向守卫）→ 正常 completed（`user-natural-end`、`stopRequested:false`、`drainOutcome:null`，非 Stopped/drain）；隐藏 `turn-resident/user-end` 不显示；同 turn 完成、保留气泡；standby/OFF/finalizing/draining 忽略，`/long-turn` 排除；默认无固定“最终总结”标题。
- **优雅停止 / 持久化 / Timeline**：首停 `draining` + 收尾总结，二次/force 强停，60s/报错/违规 fail-open + 兜底摘要；UI 提示与 Stopped；standby/OFF/child 原生直停。checkpoint、parked 无 timer、重启恢复；compaction 无自动注入，综合靠 `ledgerDigest`（≤60 轮/~18k）；历史 digest UI 隐藏；Timeline 内置防护（parked 暂停、3 次退避、`finishKind`/`usage`）。
- **dsh-bridge 跨会话连续性**：Sub→Lead source `kind:'dsh-bridge'`/`form:'relay'`（保留 `senderSessionId`/`senderRole`）；Lead→Sub `kind:'user'` 普通气泡（trigger 映射未改）。async wake 含 dsh-bridge（非 human/context/natural-end/goal/forced）；standby/open 升级 `promote:dsh-bridge`，parked 同 turn steer。
- **`probe:dsh-bridge` hold**：owned hold 参与 wait 绑定与 30s recheck，holds-gone 同 turn 唤醒；可选 `turnResident.notifyHoldChanged(sessionId)`（parked live>0 不调模型；live=0 且无 awaitUser/timeout 同 turn 唤醒；awaitUser/timeout 清 boundSources；active wait 清/缩窄；未知/OFF/child/非 open/draining/finalizing/completed 忽略）。
- **UI 与协议**：逐事件折叠；**running/waiting 保持展开（无空白），仅 completed/interrupted 默认折叠**，手动 toggle 尊重；不卸载节点、OFF 原生；保留 `finish`/`wait`/`status`/`/long-turn`；`subagentDecisionProtocol` 默认 **OFF**；prompt/tools 冻结。
**边界与范围声明**
- 聚焦于**降低阅读/回看成本、改善主代理工作流**；提供开关由用户选择。**不声明**提升完成率/交付质量/省钱。
- 仅主代理/root 启用主轮次；子代理/子会话（`origin:'subagent'`、`delegationDepth>0`、parentSession；AgentTeams 成员）仅普通 turn 与可选协议指引。
- OFF/未启用、全局 OFF 保持原生；全局 OFF 为 master gate（fail-open、`/long-turn` 拒绝、不杀 holds）。
- **Breaking（相对 v0.0.7）**：旧 manual 工具/协议移除；`subagentDecisionProtocol` 默认 ON→OFF；旧 profile/home patch 的 `turn-resident` 残留 `config:` 需清理（安装器备份并清理 profile 残留；home patch 只读警告）。

## 快速开始

前置：DSH **0.3.0-rc.4**、Node.js ≥ 20、Python 3、`patch`；可选 `dsh-claude-style` 0.23.2–0.23.5。

### 1. 隔离试用

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn
bash scripts/install.sh \
  --dsh-home /tmp/dsh-longer-turn-home --profile web \
  --fresh-profile --shadow /tmp/dsh-longer-turn-shadow --with-theme
```

`--shadow` 生成一次性 UI 运行时，`--fresh-profile` 用最小 profile；不碰真实 `~/.dsh`。

### 2. 真实安装

> [!IMPORTANT]
> 真实安装会写 `~/.dsh/profiles/web` 并可能触发热重载、中断进行中的 turn。先备份、确认无活跃长任务，仅用户批准后传 `--allow-real-profile`。安装器不改全局 DSH；`dsh web` 重启由用户/宿主执行。v0.1.1 含 Host/UI 变更，升级须重跑安装器（UI 重建）。

```bash
cd dsh-longer-turn
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --allow-real-profile
# 然后在宿主终端重启 dsh web 并刷新浏览器
```

### 3. 日常使用

正常派发任务（standby 零开销）；强制长轮次用 `/long-turn <task>`；resident 完成时调用 `turn_resident_finish` 并输出纯文本终报。设置页：Plugins → **Longer Turn (dsh-longer-turn)**。

| 组件 / 入口 | 默认（v0.1.1） | 作用域 | 关闭 / 例外效果 |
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
| 可选主题/集成 | `dsh-claude-style` **0.23.2–0.23.5**（0.23.5 当前环境；0.23.3–0.23.5 Plugins 开关可能触发主题 `pageerror`）；`@changfenhuang/dsh-genui` 0.18.2；dsh-Go 报告外露 |
| 运行时/安装 | Node.js ≥ 20；Python 3；`--shadow`/`--fresh-profile` 隔离；真实 profile 需 `--allow-real-profile` |
| 不支持 | 非 0.3.0-rc.4 DSH；`dsh-sentinel` 0.16/0.17 之外；无主题时无主题化外观 |


</details>

## 已知限制与未真机项

### 已知限制

- 锁定 DSH 0.3.0-rc.4。Standby 不启用 finish/提醒；中间轮长度/风格为 prompt 引导；自然结束为保守整句中英；最终范围依赖当前 turn `ledgerDigest`（≤60 轮/~18k，尾部截断）。
- Graceful draining 60s/报错/违规 fail-open 强停；兜底摘要不能伪造 assistant 消息（dsh-Go 可能只见 Stopped）；完成/闸门由模型遵循 prompt；prompt/tools 每 turn 冻结。
- Compaction 不再注入 digest/用户消息；历史 digest UI 隐藏；重启恢复注入新 turn；`subagentDecisionProtocol` 默认 OFF、仅 DSH 子代理。
- UI/主题：跑马灯单次、column 框 shadow、计数 roll；Sodium pageerror；Plugins 显示本机路径。
- 侧栏自动弹出**非本插件**（`dsh-better-sidebar` 0.36.0 默认；Settings → Side card 关闭）；可选 agent-identity v0.0.5 bubble（Sub→Lead `{kind:'user',form:'user'}`）按 human steer 同 turn（默认推荐 dsh-bridge；整句结束短语可触发 natural-end；armed `/long-turn` 可被消费）。
- 旧 profile/home patch 残留 `turn-resident` `config:` 会使设置页保存失败；安装器只清 profile 残留并只读告警 home patch。

### 真机验收

- **v0.1.1（当前发布）**：已 on-disk 安装，运行中进程待统一重启激活；real profile live **NOT_RUN**；离线 Host 174/174+24/24、UI 223/223、verify 20/20、watcher 全量、migrate 26/26。
- **v0.1.0（上一发布）**：real profile live **PASS 33/33**；verify 19/19。

### 未真机项（如实标注，不宣称已验证）

- **dsh-Go runtime / 上游 sentinel vitest / 付费长任务：NOT_RUN**。
- **v0.1.1 真机**：NOT_RUN（已 on-disk 安装，待统一重启激活）；`dsh-bridge` 需按契约发送 source；`notifyHoldChanged` 可选。
- Timeline 整轮 1 次 active setup（parked 0）；attempts 1–3 为 harness 问题（非产品）；natural-end 后 in-flight tool 被拒一次为设计内修订（同 turn）。

### 权限与安全边界

- 真实 `~/.dsh` 写入/安装/升级与 `dsh web` 重启须用户批准；脚本默认只操作隔离目标。
- 公共树不含本机路径/凭据/session UUID/内部证据路径；历史/tags/releases 不改写。

## 许可证与致谢

项目代码：[MIT](LICENSE)。第三方声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。

WebUI 版式/文案/折叠约定参考 DSH 官方 turn-process 视图及 `dsh-claude-style` 0.23.2–0.23.5（MIT, Copyright (c) 2026 Nwflower）并只用其公开 `--dsh-claude-*` CSS 属性；未拷贝/再分发源码或样式表，Sodium（PolyForm Shield）与字体/美术资源未使用。详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。
