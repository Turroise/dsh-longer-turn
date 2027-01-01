[简体中文](README.md) | [English](README.en.md)

# DSH Longer Turn（长任务常驻）

为 DeepSeek Harness（DSH 0.4.0-rc.2）提供事件驱动的长轮次常驻与可折叠任务容器呈现。

> **当前树：v0.1.5 候选（DSH 0.4.0-rc.2）**。最新发布仍 **v0.1.3**；v0.1.4 从未发布、由 v0.1.5 取代（已包含其 DSH 0.4 适配）；v0.1.5 尚未发布；真实 profile 已安装并重启，5 行 active，完整 102/103 功能验收 NOT_RUN（待续）。说明见 [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases) 与 [v0.1.5](docs/releases/v0.1.5.md)（[v0.1.4 归档](docs/releases/v0.1.4.md)）。

## 速览

| 项目 | 值 |
| --- | --- |
| DSH 基线 | **0.4.0-rc.2**；补丁官方包：`dsh-agent-loop`、`dsh-client-ui-chat`、`dsh-timeline`（全部 0.4.0-rc.2）；`engines.dsh >=0.4.0-rc.2 <0.4.0` |
| 侵入级别 | 最小内核补丁 + Host 插件 + 重建 `ui-chat` + 内置修补 Timeline；只写 profile 依赖/bundles/软链/patch |
| 隔离试用 | `bash scripts/install.sh --dsh-home /tmp/dsh-longer-turn-home --profile web --fresh-profile --shadow /tmp/dsh-longer-turn-shadow --with-theme` |
| 可逆性 | 安装前备份 profile；`rollback.sh` 回滚 |

## Before / After

| 维度 | Before（原生 DSH） | After（本插件） |
| --- | --- | --- |
| turn 组织 | 外部消息到达时 turn 往往已结束，长任务被切成多个 turn | 同一目标的外部事件收进同一长轮次的内部轮次 |
| 过程呈现 | 过程分散、各自折叠 | 外层容器统一收纳；内部轮次可展开，完成后收起留报告 |
| 完成边界 | 模型停下即结束 | resident 由 `finish` + 纯文本总结结束；standby 原生结束 |

## 核心能力与边界

**能力**
- **DSH 0.4.0-rc.2 适配**：agent-loop/Timeline/ui-chat 重基线；Host 将 `attached` 前景 job 排除出异步 hold；Timeline 兼容 0.4 `auxiliary-model`；契约不变：`registerFinishGuard`、state/stop/finish、Timeline 工具、无提醒停点。
- **Lazy standby 与 `/long-turn`**：主代理 ON 新 turn 先 standby，普通回复原生 1 步结束；仅 `/long-turn`、本轮异步 hold、人工注入，或 native standby 中合法的显式 `turn_resident_wait`（先升级同一 turn 再等待；无效请求不升级）升级 resident。
- **中间轮阶段记录 + 最终仅本长轮次**：中间轮 2–4 短点；最终只综合当前长轮次；`ledgerDigest` 按当前 turn 过滤。
- **显式完成 / 子句级自然结束**：`finish`（`complete`/`gate`）+ 纯文本终报；子句级自然结束（human only）→ `user-natural-end`；隐藏 `user-end`；同 turn；finish 保留 holds。
- **无提醒停点**：有 owned holds 且未 finish/wait → 静默 auto-park（不注入提示/不额外调模型；`autoFinishWhenUndecided=true` 且末步可见纯文本 → `undecided-auto-finish`；cost-gate probe 例外仍 auto-park）。无 hold：末步纯文本 0 工具 → `implicit-complete`；tool-only/空停点 fail-open `no-visible-completion`；finalizing 不合规 → fail-open `finish-summary-rejected`。`waitIntent` 不被合成上下文快照清空。
- **`registerFinishGuard`**：`turnResident.registerFinishGuard(id, fn)` 在 `turn_resident_finish` 同调用内按序运行（同步/异步）；拒绝为普通工具结果，抛错 fail-open；`dsh-agent-factory` 0.0.10（兼容 0.0.8+）已接入。
- **优雅停止 / 持久化 / Timeline**：首停 `draining` + 收尾总结，二次/force 强停，60s fail-open；standby/OFF/child 原生直停；checkpoint/重启恢复；compaction 无自动注入；历史 digest 隐藏；费用防护 Timeline 始终加载。
- **dsh-bridge 跨会话连续性**：Sub→Lead `dsh-bridge`/`relay`；Lead→Sub 普通 user 气泡；async wake；`probe:dsh-bridge` 参与 wait/30s recheck/holds-gone；`notifyHoldChanged(sessionId)` 仅在无 awaitUser/timeout 时同 turn 唤醒。
- **UI 与协议**：逐事件折叠；running/waiting 保持展开，仅 completed/interrupted 默认折叠；隐藏 `user-end`；设置页三张可展开组件卡与中文名；保留 `finish`/`wait`/`status`/`/long-turn`。

**边界与范围声明**
- 聚焦降低阅读/回看成本、改善主代理工作流；开关由用户选择。**不声明**提升完成率/交付质量/省钱。
- 仅主代理/root 启用主轮次；子代理/子会话（含 AgentTeams 成员）仅普通 turn 与可选指引。
- OFF/未启用、全局 OFF 保持原生；全局 OFF 为 master gate（fail-open、`/long-turn` 拒绝）。
- **Breaking（相对 v0.0.7）**：旧 manual 工具/协议移除；`subagentDecisionProtocol` 默认 ON→OFF；旧 patch 残留 `turn-resident` `config:` 需清理（安装器清 profile；home patch 只读警告）。

## 快速开始

前置：DSH **0.4.0-rc.2**、Node ≥ 20、Python 3、`patch`；可选 `dsh-claude-style` 0.23.2–0.23.5。

### 1. 隔离试用

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git && cd dsh-longer-turn
bash scripts/install.sh --dsh-home /tmp/dsh-longer-turn-home --profile web --fresh-profile \
  --shadow /tmp/dsh-longer-turn-shadow --with-theme
```

`--shadow` 生成一次性 UI 运行时，`--fresh-profile` 用最小 profile；不碰真实 `~/.dsh`。

### 2. 真实安装

> [!IMPORTANT]
> 真实安装会写 `~/.dsh/profiles/web` 并可能触发热重载/中断 turn。先备份、确认无活跃长任务，仅用户批准后传 `--allow-real-profile`。安装器不改全局 DSH；重启由用户/宿主执行。

```bash
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --allow-real-profile  # 之后由宿主重启 dsh web 并刷新浏览器
```

### 3. 日常使用

正常派发任务（standby 零开销）；强制长轮次用 `/long-turn <task>`；resident 完成时调用 `turn_resident_finish` 并输出纯文本终报。设置页：Plugins → **Longer Turn**。

| 组件 / 入口 | 默认（v0.1.5） | 作用域 | 关闭 / 例外效果 |
| --- | --- | --- | --- |
| 全局长轮次 `globalLongTurnEnabled` | ON | 所有主代理 | master gate：禁用/fail-open；`/long-turn` 拒绝；ON 恢复（保留会话 opt-out） |
| 会话开关 | ON | 单个会话 | 立即回退原生；持久化；不影响其它会话 |
| 子代理协议 `subagentDecisionProtocol` | **OFF** | 仅 DSH 子代理 | OFF 不注入提示、`lead_decision` disabled；不影响 AgentTeams |
| 未决自动结束 `autoFinishWhenUndecided` | **OFF** | 主代理 resident | OFF：有 owned holds 时静默 auto-park；ON：可见纯文本停点 → `undecided-auto-finish`（最后纯文本即 final，holds 不取消） |
| `/long-turn` | 命令 | 单轮强制 | 正常 user 气泡；busy 同 turn steer，idle 起 forced turn；不改持久开关/不跨会话；全局 OFF 拒绝 |
| `turn_resident_finish` | 工具 | resident 主代理 | `complete`/`gate` + 纯文本最终总结；`detach` 只忽略 holds |
| 手动 resident（v0.0.7） | — | — | **v0.0.8 已移除** `report_submit`/`enable`/`disable` 与 manual 协议 |

工具用法见 [工具指南](docs/TOOLS.md)。

## 回滚 / 卸载

> [!WARNING]
> 回滚前先停止活跃长任务。不要用 Plugins 卸载按钮替代 `scripts/rollback.sh`（不恢复安装备份）。回滚仅恢复活动安装；客户端资源或 profile 变更需重启/刷新。

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` 恢复备份 profile、删除软链/shadow 运行时与 `~/.dsh/longer-turn`；回滚后重启 `dsh web`。

## <details><summary>工作原理与兼容矩阵</summary>

### 架构

DSH 0.4.0-rc.2 无公开扩展点能停驻 turn 或改变整轮折叠。bundle 含：**最小内核补丁**（0.4.0-rc.2 `agent-loop`：parked、优雅停止、wake gate）、**Host 插件**（`turn-resident` + `subagent-protocol.js` + `turn-watcher`）、**重建 `ui-chat`**（0.4.0-rc.2 上游 + 本插件改动）与**内置修补 `dsh-timeline`**（0.4.0-rc.2，`turn-resident-timeline` 替换 `timeline-experimental`：parked 暂停、3 次退避、`finishKind`/`usage`、`AuxiliaryModel`）。host-only 组件行用 `dsh-longer-turn/*` 子路径与 `row-locale`；Timeline/界面行用相对路径（否则 DSH client-modules 不注册浏览器客户端）。安装器暂存 bundle、建软链并加入 `dsh.profile.bundles`。**不要给 `turn-resident` row 加 `config:`**（安装器清理 profile 残留；home patch 只读告警）。parked 不跨重启（checkpoint 只读恢复）。

### 兼容矩阵

| 项目 | 支持 / 验证状态 |
| --- | --- |
| DSH | **0.4.0-rc.2**（`agent-loop`、`ui-chat`、`timeline` 均 0.4.0-rc.2；`engines.dsh >=0.4.0-rc.2 <0.4.0`）；其它版本未验证（已发布 v0.1.3 面向 DSH 0.3.0-rc.5） |
| 可选主题/集成 | `dsh-claude-style` 0.23.2–0.23.5；`@changfenhuang/dsh-genui` 0.18.2；`dsh-agent-factory` 0.0.10（兼容 0.0.8+）；dsh-Go 报告外露 |
| 运行时/安装 | Node.js ≥ 20；Python 3；`--shadow`/`--fresh-profile` 隔离；真实 profile 需 `--allow-real-profile` |
| 不支持 | 非 0.4.0-rc.2 DSH；`dsh-sentinel` 0.16/0.17 之外；无主题时无主题化外观 |

</details>

## 已知限制与未真机项

### 已知限制

- 锁定 DSH 0.4.0-rc.2。Standby 不启用 finish/提醒；自然结束为辅助启发式；停点无 reminder/decision 提示：有 owned holds 静默 park（或 `autoFinishWhenUndecided`），无 hold 走 implicit-complete / fail-open。
- **费用防护 Timeline 始终开启**：DSH 0.4.0-rc.2 无行级锁定 API；设置页无其开关，重建客户端隐藏该行开关，但编程/旧客户端仍可切换——请勿关闭 `turn-resident-timeline`，否则失去 parked 暂停/重试防护。
- 设置页三张卡/中文名由重建 client 提供；旧客户端仅显示原始组件行与开关。Plugins 列表仅 host-only 行本地化；Timeline/长轮次界面行保持相对路径以加载客户端（包子路径行会被 DSH client-modules 忽略），显示原始路径。
- 主题 0.4 flow-gap：0.23.5 Sodium 进程流改写未匹配 0.4 选择器；历史分页未实跑。
- Compaction 不注入 digest；重启恢复注入新 turn；`subagentDecisionProtocol` 默认 OFF、仅 DSH 子代理。UI：跑马灯/column shadow/roll/Sodium pageerror。
- 侧栏自动弹出**非本插件**（`dsh-better-sidebar` 0.36.0；Settings → Side card 关闭）。
- **v0.1.5 已安装但完整真机功能验收尚未完成**：真实 profile 已升级到 DSH 0.4.0-rc.2 + v0.1.5，重启后 timeline/agent-loop/host/watcher/ui-chat 5 行 active、日志无 incompatible；102/103 功能验收（含 standby 显式等待跨会话）NOT_RUN（用户暂停）。v0.1.4 历史基线真机 PASS 22/22（未发布）。dsh-later 1.21.0 待办提醒问题已提上游 PR #18（OPEN，未合入/未实装验证；无需改 Host）。
- 旧 patch 残留 `turn-resident` `config:` 会使设置页保存失败；安装器清 profile 残留并告警 home patch。

### 真机验收

- **v0.1.3（已发布；DSH 0.3.0-rc.5）**：real profile live **PASS 22/22**（2026-12-26 安装+重启）；离线 Host 220/220+24/24、UI 234/234、verify 22/22、watcher 143/143、migrate 26/26。
- **v0.1.4（历史候选；DSH 0.4.0-rc.1；从未发布）**：real profile live **PASS 22/22**（2026-12-27 安装+重启；历史基线，由 v0.1.5 取代）；隔离 0.4 shadow smoke **22/22 PASS**，离线套件见 release notes。
- **v0.1.5（当前候选；DSH 0.4.0-rc.2）**：real profile live **PARTIAL**（2027-01-01 安装+重启；5 行 active、无 incompatible 日志；完整 102/103 功能验收 NOT_RUN）；隔离离线 Host core **237/237** + final-exposure **24/24**（新增 standby 显式等待用例）；其余套件沿用 v0.1.4 基线（本版仅重基线 kernel/Timeline 元数据与路径，逻辑与 UI 未改）。

### 未真机项（如实标注，不宣称已验证）

- **v0.1.5 / DSH 0.4.0-rc.2 真机功能验收（102/103）：NOT_RUN**（已安装+重启，5 行 active；隔离验证不等同完整真机功能验证）；v0.1.4 真机 PASS 22/22 为历史基线（未发布），v0.1.3 真机 PASS 22/22 为上一发布基线。
- **dsh-Go runtime / 上游 sentinel vitest / 付费长任务：NOT_RUN**。
- 全局 OFF 的 `/long-turn` 拒绝、协议 OFF 子代理提示、`ask_user_question`、checkpoint 重启、真实 compaction：离线覆盖，未单独真机复测。

### 权限与安全边界

- 真实 `~/.dsh` 写入/安装/升级与 `dsh web` 重启须用户批准；脚本默认只操作隔离目标；公共树不含本机路径/凭据/session UUID；历史/tags/releases 不改写。

## 许可证与致谢

项目代码：[MIT](LICENSE)。第三方声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。

WebUI 版式/文案/折叠约定参考 DSH 官方 turn-process 视图及 `dsh-claude-style` 0.23.2–0.23.5（MIT, Copyright (c) 2026 Nwflower），仅用公开 `--dsh-claude-*` CSS 属性；未拷贝源码/样式表，Sodium 与字体未使用。
