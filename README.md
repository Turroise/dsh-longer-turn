[简体中文](README.md) | [English](README.en.md)

# DSH Longer Turn（长任务常驻）

为 DeepSeek Harness（DSH 0.3.0-rc.4）提供事件驱动的长轮次常驻与可折叠任务容器呈现。

> **当前版本：v0.0.9**（2026-12-21）。版本说明见 [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases) 与 [`docs/releases/v0.0.9.md`](docs/releases/v0.0.9.md)。

## 速览

| 项目 | 值 |
| --- | --- |
| DSH 基线 | **0.3.0-rc.4**；替换/补丁官方包：`@deepseek-ai/dsh-agent-loop`、`@deepseek-ai/dsh-client-ui-chat`（均 0.3.0-rc.4） |
| 侵入级别 | 最小内核补丁 + Host 插件 + 重建 `ui-chat` + 内置修补版 Timeline；只写 profile 依赖/bundles/软链/小段 patch；**不改全局 DSH** |
| 隔离试用 | `bash scripts/install.sh --dsh-home /tmp/dsh-longer-turn-home --profile web --fresh-profile --shadow /tmp/dsh-longer-turn-shadow --with-theme` |
| 可逆性 | 安装前备份 profile；`rollback.sh --allow-real-profile` 回滚活动安装 |

## Before / After

| 维度 | Before（原生 DSH） | After（本插件） |
| --- | --- | --- |
| turn 组织 | 外部消息到达时当前 turn 往往已结束，长任务被切成多个 turn | 同一目标的外部事件收进同一外层长轮次的内部轮次（round） |
| 过程呈现 | 过程分散、各自折叠 | 外层容器统一收纳；内部轮次可展开，完成后收起留报告 |
| 完成边界 | 模型停下即结束 | resident 由 `finish`（complete/gate）+ 纯文本总结结束；standby 原生结束 |
| 回看与复核 | 跨多个 turn 拼凑 | 一个容器内按轮次回看，节点保持挂载、可展开 |
| 关闭/卸载后 | 原生行为 | 恢复原生；不改写会话日志 |

## 核心能力与边界

**能力（v0.0.9）**
- **Lazy auto-promotion（standby 原生直通）**：主代理 ON 新 turn 先 standby，普通消息/纯文本回复按原生 1 步结束（零额外工具/提醒/记录/延迟/调用）；仅 `/long-turn`、本轮异步 hold（子代理/job/watcher/sentinel）或人工注入时升级 resident。
- **`/long-turn` 正常用户气泡**：`/long-turn <task>` 以 normal user source 呈现为普通用户气泡（无“收到执行请求”触发条）；运行中同 turn steer，空闲起 forced turn；arm 语义不变。
- **显式完成**：resident 主代理用 `turn_resident_finish`（`complete`/`gate`）+ 纯文本最终总结（综合全部内部轮次）；未 finish 3 次提醒、final 后 3 次违规 fail-open。
- **优雅停止**：resident 首停 `draining` 注入收尾总结（`drainOutcome:'summarized'`）；二次停止/force 立即强停；60s/报错/违规 fail-open + 宿主兜底摘要；UI 显示“正在生成收尾总结（再次点击立即强停）”与 Stopped；standby/OFF/child 原生直停。
- **Checkpoint / compaction**：持久化 checkpoint；parked 无 timer；重启只读加载并注入恢复上下文；**compaction 不再自动注入 digest/用户消息**（无新 turn/调用），早期轮次综合由 `finish`/`status`/`wait` 工具结果中的 `ledgerDigest` 保障（最多 60 轮/~18k、含早期输出）；历史 digest 在 UI 隐藏。
- **两级折叠 UI**：逐事件折叠、运行中自动展开、完成后收起；不卸载节点；OFF 还原原生样式。
- **协议精简与静态 prompt/tools**：移除 `report_submit`/`enable`/`disable` 与 manual 协议；保留 `finish`/`wait`/`status`（只读）/`/long-turn`；`lead_decision` 独立模块，`subagentDecisionProtocol` 默认 **OFF**；每 turn prompt/tools 冻结（单一 `main-policy`）。

**边界与范围声明**
- 聚焦于**降低阅读/回看成本、改善主代理工作流**；提供开关由用户选择。**不声明**提升完成率/交付质量/省钱。
- 仅主代理/root 启用主轮次；子代理/子会话（`origin:'subagent'`、`delegationDepth>0`、parentSession；AgentTeams 成员）只运行普通 turn 与可选协议指引。
- OFF/未启用、全局 OFF 保持原生；全局 OFF 为 master gate（fail-open、`/long-turn` 拒绝、不杀 holds）。
- **Breaking（相对 v0.0.7）**：旧 manual 工具/协议移除；`subagentDecisionProtocol` 默认 ON→OFF；旧 profile/home patch 的 `turn-resident` 残留 `config:` 需清理（安装器备份并清理 profile 残留；home patch 只读警告）。

## 快速开始

前置：DSH **0.3.0-rc.4**、Node.js ≥ 20、Python 3、`patch`（或 Python 回退）。可选：`dsh-claude-style` 0.23.2–0.23.5。

### 1. 先在隔离环境试用

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn
bash scripts/install.sh \
  --dsh-home /tmp/dsh-longer-turn-home --profile web \
  --fresh-profile --shadow /tmp/dsh-longer-turn-shadow --with-theme
```

`--shadow` 生成一次性重建 UI 运行时，`--fresh-profile` 用最小 profile；**不触碰真实 `~/.dsh`**。

### 2. 真实安装

> [!IMPORTANT]
> 真实安装会写入 `~/.dsh/profiles/web` 并可能触发热重载、中断进行中的 turn。先备份、确认无活跃长任务，仅在用户批准后传 `--allow-real-profile`。安装器不改全局 DSH；重启 `dsh web` 由用户/宿主执行。v0.0.9 含 Host/UI 变更，升级必须重跑安装器（UI 重建）。

```bash
cd dsh-longer-turn
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --allow-real-profile
# 然后在宿主终端重启 dsh web 并刷新浏览器
```

### 3. 日常使用与默认值

正常派发任务（standby 零额外开销）；强制长轮次用 `/long-turn <task>`；resident 完成时主代理调用 `turn_resident_finish` 并输出纯文本最终报告。设置页：Plugins → **Longer Turn (dsh-longer-turn)**。

| 组件 / 入口 | 默认（v0.0.9） | 作用域 | 关闭 / 例外效果 |
| --- | --- | --- | --- |
| 全局长轮次 `globalLongTurnEnabled` | ON | 所有主代理 | master gate：禁用/fail-open；`/long-turn` 拒绝；ON 恢复（保留会话 opt-out） |
| 会话开关 | ON | 单个会话 | 立即回退原生；持久化；不影响其它会话 |
| 子代理协议 `subagentDecisionProtocol` | **OFF** | 仅 DSH 子代理 | OFF 不注入提示、`lead_decision` disabled；不影响 AgentTeams |
| `/long-turn` | 命令 | 单轮强制 | 正常 user 气泡；busy 同 turn steer，idle 起 forced turn；不改持久开关/不跨会话；全局 OFF 拒绝 |
| `turn_resident_finish` | 工具 | resident 主代理 | `complete`/`gate` + 纯文本最终总结；`detach` 只忽略 holds |
| 手动 resident（v0.0.7） | — | — | **v0.0.8 已移除** `report_submit`/`enable`/`disable` 与 manual 协议 |

## 回滚 / 卸载

> [!WARNING]
> 回滚前先停止活跃长任务。不要用 Plugins 页面的卸载按钮替代 `scripts/rollback.sh`：包管理器卸载不会恢复安装脚本的备份。回滚仅针对当前活动安装，不恢复非安装器写入/后续手工修改；若改了客户端资源或 profile，需重启 `dsh web`/刷新浏览器。

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` 恢复备份的 profile 文件、删除安装器创建的软链/shadow 运行时，并删除 `~/.dsh/longer-turn`；回滚后重启 `dsh web`。

## <details><summary>工作原理与兼容矩阵</summary>

### 架构

DSH 0.3.0-rc.4 无公开扩展点能在不阻塞 `agent/turn-stopping` 时停驻 turn，也无整轮折叠槽位。bundle 含：**最小内核补丁**（`agent-loop` parked 阶段、优雅停止 `setStopHandler`/`forceCancel`、`setWakeGate`）、**Host 插件**（`turn-resident` + `subagent-protocol.js` + `turn-watcher`）、**重建 `ui-chat`** 与**内置修补版 `@deepseek-ai/dsh-timeline` 0.3.0-rc.4**（`turn-resident-timeline` 替换官方 `timeline-experimental`：parked 暂停 Timeline 报告、失败最多 3 次退避、`finishKind`/`usage` 诊断）。安装器暂存 bundle 到 `$DSH_HOME/longer-turn/plugin/dsh-longer-turn` 并建软链/加入 `dsh.profile.bundles`；bundle patch 替换 `agent-loop`/`ui-chat`。**不要给 `turn-resident` row 加 `config:`**（`install.sh`/`profile-migrate.py --check` 清理 profile 残留；home patch 只读告警）。parked 不跨重启：checkpoint 只读加载并注入恢复上下文。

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

- 锁定 DSH 0.3.0-rc.4；升级需重生成内核补丁/UI 并重验。Standby 普通任务不启用 finish/提醒。
- Graceful draining 60s/报错/违规 fail-open 强停；宿主兜底摘要不能伪造 assistant 消息（模型未产出纯文本总结时 dsh-Go 可能只见普通消息与 Stopped）。
- Compaction：不再自动注入 digest/用户消息（无新 turn/调用）；综合依赖 finish/status/wait 的 ledgerDigest（最多 60 轮/~18k，输出尾部截断；不保证逐字回看）；历史 digest UI 隐藏；重启恢复注入新 turn。
- 完成/闸门由模型遵循 prompt（无 gate 分类器）；3 次提醒/final 后 3 次违规 fail-open。Prompt/tools 每 turn 冻结。
- `subagentDecisionProtocol` 默认 OFF、仅 DSH 子代理；AgentTeams 工具 schema 不暴露 `lead_decision`（成员用自身消息 + 批量 `[NEED_LEAD_DECISION]`）。
- UI/主题：跑马灯单次、column 框 shadow 验证、计数 roll；Sodium pageerror。
- 旧 profile/home patch 残留 `turn-resident` `config:` 会使设置页保存失败；安装器只清理 profile 残留并只读告警 home patch。

### 真机验收

- **v0.0.9（已发布）**：real profile live **PASS 56/56**——slash 气泡/steer **19/19**（空闲正常气泡/forced/finish；parked 同 turn steer、无新 turn、job 同 turn settle）、10 分钟 parked 回归 **25/25**（parked 590.4s、38 samples、全 delta=0；整轮 Timeline 1 次 active-setup 请求/0 fail/parked 0；ledger +7/+$0.022641138）、digest/no-compaction **12/12**（无注入；finish `ledgerDigest`；final `V008_10MIN_DONE`）。
- **v0.0.8**：REAL 56/56 + 10 分钟 parked 19/19 + 2h 21/21。

### 未真机项（如实标注，不宣称已验证）

- **dsh-Go runtime：NOT_RUN**（仅结构断言/离线）；上游 sentinel vitest、付费模型长任务：NOT_RUN。
- 全局 OFF 的 `/long-turn` 拒绝、协议 OFF 子会话提示、`ask_user_question` 闸门、checkpoint 重启恢复、真实 compaction：core/fixtures/离线覆盖，未单独真机复测。
- 整轮 Timeline 1 次 active setup 请求（parked 0、无 failure）；98 attempt1 为 harness 断言问题（非产品）。

### 权限与安全边界

- 真实 `~/.dsh` 写入/安装/升级与 `dsh web` 重启须用户批准；脚本默认只操作隔离目标。
- 公共树不含本机路径/凭据/session UUID/内部证据路径；已发布历史/tags/releases 不改写。

## 许可证与致谢

项目代码：[MIT](LICENSE)。第三方声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。

WebUI 版式、文案、折叠与 process-summary 约定参考 DSH 官方 turn-process 视图及 `dsh-claude-style` 0.23.2–0.23.5（MIT，Copyright (c) 2026 Nwflower）的交互语言，并使用其公开 `--dsh-claude-*` CSS 属性；未拷贝或再分发源码/样式表，Sodium（PolyForm Shield）与字体/美术资源未使用。详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。
