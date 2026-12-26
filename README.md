[简体中文](README.md) | [English](README.en.md)

# DSH Longer Turn（长任务常驻）

为 DeepSeek Harness（DSH 0.3.0-rc.5）提供事件驱动的长轮次常驻与可折叠任务容器呈现。

> **当前树：v0.1.3**（2026-12-26 已发布；含并入的 v0.1.2 改动）。说明见 [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases) 与 [v0.1.3](docs/releases/v0.1.3.md)。

## 速览

| 项目 | 值 |
| --- | --- |
| DSH 基线 | **0.3.0-rc.5**；补丁官方包：`@deepseek-ai/dsh-agent-loop`、`@deepseek-ai/dsh-client-ui-chat`、`@deepseek-ai/dsh-timeline`（全部 rc.5） |
| 侵入级别 | 最小内核补丁 + Host 插件 + 重建 `ui-chat` + 内置修补 Timeline；只写 profile 依赖/bundles/软链/小段 patch |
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
- **Lazy standby 与 `/long-turn`**：主代理 ON 新 turn 先 standby，普通回复原生 1 步结束；仅 `/long-turn`、本轮异步 hold 或人工注入升级 resident。`/long-turn <task>` 为普通 user 气泡；运行中同 turn steer，空闲 forced turn。
- **中间轮阶段记录 + 最终仅本长轮次**：中间轮 2–4 短点/1–3 句；最终只综合当前长轮次；`ledgerDigest` 按当前 turn 过滤。
- **显式完成 / 子句级自然结束**：`finish`（`complete`/`gate`）+ 纯文本终报；**子句级**自然结束（负向守卫、human only）→ `user-natural-end`（非 Stopped/drain）；隐藏 `user-end`；同 turn；finish 保留 holds；无固定标题。
- **无提醒停点（最终）**：有 owned live holds 且未 finish/wait → **静默 auto-park**，不注入提示、不额外调用模型、不产生提醒小轮次；`autoFinishWhenUndecided=true` 且末步可见纯文本 → `undecided-auto-finish`（complete/source `undecided`，holds 不取消）；`probe:cost-gate*` 例外仍 auto-park。
- **无 hold 停点**：末步可见纯文本 0 工具 → `implicit-complete`；tool-only/空停点 fail-open `no-visible-completion`；finalizing 响应不合规 → 记 rejected 并 fail-open `finish-summary-rejected`（不再发结束提醒）。`waitIntent` 不被合成上下文快照清空。
- **`registerFinishGuard`**：`turnResident.registerFinishGuard(id, fn)` 在 `turn_resident_finish` 同一调用内按序运行（同步/异步）；拒绝为普通工具结果（非异常），抛错 fail-open；`dsh-agent-factory` 0.0.8 已接入（其负责 review/收口策略）。
- **静态 prompt 中性 `Ending decision`**：验收/交接/只剩后台 → 可 finish；需求未完成 → wait/继续；finish 不杀 holds；未决定时由配置静默决定。
- **优雅停止 / 持久化 / Timeline**：首停 `draining` + 收尾总结，二次/force 强停，60s fail-open；standby/OFF/child 原生直停；checkpoint/重启恢复；compaction 无自动注入；历史 digest 隐藏；费用防护 Timeline 始终加载。
- **dsh-bridge 跨会话连续性**：Sub→Lead `kind:'dsh-bridge'`/`form:'relay'`；Lead→Sub `kind:'user'` 普通气泡；async wake；`probe:dsh-bridge` 参与 wait/30s recheck/holds-gone；`notifyHoldChanged(sessionId)` 仅在无 awaitUser/timeout 时同 turn 唤醒。
- **UI 与协议**：逐事件折叠；**running/waiting 保持展开，仅 completed/interrupted 默认折叠**；隐藏 `user-end`（及历史 decision）；设置页三张可展开组件卡，含“始终开启”徽标与中文名；保留 `finish`/`wait`/`status`/`/long-turn`。
**边界与范围声明**
- 聚焦**降低阅读/回看成本、改善主代理工作流**；开关由用户选择。**不声明**提升完成率/交付质量/省钱。
- 仅主代理/root 启用主轮次；子代理/子会话（含 AgentTeams 成员）仅普通 turn 与可选指引。
- OFF/未启用、全局 OFF 保持原生；全局 OFF 为 master gate（fail-open、`/long-turn` 拒绝、不杀 holds）。
- **Breaking（相对 v0.0.7）**：旧 manual 工具/协议移除；`subagentDecisionProtocol` 默认 ON→OFF；旧 patch 残留 `turn-resident` `config:` 需清理（安装器清 profile；home patch 只读警告）。

## 快速开始

前置：DSH **0.3.0-rc.5**、Node ≥ 20、Python 3、`patch`；可选 `dsh-claude-style` 0.23.2–0.23.5。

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
> 真实安装会写 `~/.dsh/profiles/web` 并可能触发热重载、中断进行中的 turn。先备份、确认无活跃长任务，仅用户批准后传 `--allow-real-profile`。安装器不改全局 DSH；`dsh web` 重启由用户/宿主执行。

```bash
cd dsh-longer-turn
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --allow-real-profile
# 然后在宿主终端重启 dsh web 并刷新浏览器
```

### 3. 日常使用

正常派发任务（standby 零开销）；强制长轮次用 `/long-turn <task>`；resident 完成时调用 `turn_resident_finish` 并输出纯文本终报。设置页：Plugins → **Longer Turn**。

| 组件 / 入口 | 默认（v0.1.3） | 作用域 | 关闭 / 例外效果 |
| --- | --- | --- | --- |
| 全局长轮次 `globalLongTurnEnabled` | ON | 所有主代理 | master gate：禁用/fail-open；`/long-turn` 拒绝；ON 恢复（保留会话 opt-out） |
| 会话开关 | ON | 单个会话 | 立即回退原生；持久化；不影响其它会话 |
| 子代理协议 `subagentDecisionProtocol` | **OFF** | 仅 DSH 子代理 | OFF 不注入提示、`lead_decision` disabled；不影响 AgentTeams |
| 未决自动结束 `autoFinishWhenUndecided` | **OFF** | 主代理 resident | OFF：有 owned holds 时静默 auto-park；ON：可见纯文本停点 → `undecided-auto-finish`（最后纯文本即 final，holds 不取消） |
| `/long-turn` | 命令 | 单轮强制 | 正常 user 气泡；busy 同 turn steer，idle 起 forced turn；不改持久开关/不跨会话；全局 OFF 拒绝 |
| `turn_resident_finish` | 工具 | resident 主代理 | `complete`/`gate` + 纯文本最终总结；`detach` 只忽略 holds |
| 手动 resident（v0.0.7） | — | — | **v0.0.8 已移除** `report_submit`/`enable`/`disable` 与 manual 协议 |

工具怎么用、何时用、在等什么：见 [工具指南](docs/TOOLS.md)。

## 回滚 / 卸载

> [!WARNING]
> 回滚前先停止活跃长任务。不要用 Plugins 卸载按钮替代 `scripts/rollback.sh`（不恢复安装备份）。回滚仅恢复活动安装；客户端资源或 profile 变更需重启/刷新。

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` 恢复备份 profile、删除软链/shadow 运行时与 `~/.dsh/longer-turn`；回滚后重启 `dsh web`。

## <details><summary>工作原理与兼容矩阵</summary>

### 架构

DSH 0.3.0-rc.5 无公开扩展点能停驻 turn 或改变整轮折叠。bundle 含：**最小内核补丁**（rc.5 `agent-loop`：parked、优雅停止、wake gate）、**Host 插件**（`turn-resident` + `subagent-protocol.js` + `turn-watcher`）、**重建 `ui-chat`**（rc.5）与**内置修补 `@deepseek-ai/dsh-timeline`**（rc.5，`turn-resident-timeline` 替换 `timeline-experimental`：parked 暂停、3 次退避、`finishKind`/`usage`）。host-only 组件行用 `dsh-longer-turn/*` 子路径与 `row-locale`；Timeline/界面行用相对路径（否则 rc.5 client-modules 不注册客户端）。安装器暂存 bundle、建软链并加入 `dsh.profile.bundles`。**不要给 `turn-resident` row 加 `config:`**（安装器清理 profile 残留；home patch 只读告警）。parked 不跨重启（checkpoint 只读恢复）。

### 兼容矩阵

| 项目 | 支持 / 验证状态 |
| --- | --- |
| DSH | **0.3.0-rc.5**（`agent-loop`、`ui-chat`、`timeline` 0.3.0-rc.5；旧 rc.4 payload 被兼容门禁禁用，已升级）；其它版本未验证 |
| 可选主题/集成 | `dsh-claude-style` 0.23.2–0.23.5（0.23.3–0.23.5 Plugins 开关可能 `pageerror`）；`@changfenhuang/dsh-genui` 0.18.2；`dsh-agent-factory` 0.0.8；dsh-Go 报告外露 |
| 运行时/安装 | Node.js ≥ 20；Python 3；`--shadow`/`--fresh-profile` 隔离；真实 profile 需 `--allow-real-profile` |
| 不支持 | 非 0.3.0-rc.5 DSH；`dsh-sentinel` 0.16/0.17 之外；无主题时无主题化外观 |


</details>

## 已知限制与未真机项

### 已知限制

- 锁定 DSH 0.3.0-rc.5。Standby 不启用 finish/提醒；自然结束为辅助启发式；停点无 reminder/decision 提示：有 owned holds 静默 park（或按 `autoFinishWhenUndecided` 自动完成），无 hold 走 implicit-complete / fail-open。
- **费用防护 Timeline 始终开启**：DSH 0.3.0-rc.5 无行级锁定 API；设置页无其开关，重建客户端隐藏该行开关，但编程/旧客户端仍可切换——请勿关闭 `turn-resident-timeline`，否则失去 parked 暂停/重试防护。
- 设置页三张卡/中文名由重建 client 提供；旧客户端仅显示原始组件行与开关。Plugins 列表仅 host-only 行本地化；Timeline/长轮次界面行保持相对路径以加载客户端（包子路径行会被 DSH 0.3.0-rc.5 client-modules 忽略），显示原始路径。
- Graceful draining 60s fail-open 强停；兜底摘要不能伪造 assistant 消息；完成/闸门由模型遵循 prompt；prompt/tools 冻结。
- Compaction 不注入 digest；重启恢复注入新 turn；`subagentDecisionProtocol` 默认 OFF、仅 DSH 子代理。UI：跑马灯/column shadow/roll/Sodium pageerror。
- 侧栏自动弹出**非本插件**（`dsh-better-sidebar` 0.36.0；Settings → Side card 关闭）。
- 旧 patch 残留 `turn-resident` `config:` 会使设置页保存失败；安装器清 profile 残留并告警 home patch。

### 真机验收

- **v0.1.3（已发布；DSH rc.5）**：real profile live **PASS 22/22**（2026-12-26 安装+重启）；Host 220/220+24/24、UI 234/234、verify 22/22、watcher 143/143、migrate 26/26。
- **v0.1.1（历史版本）**：离线 Host 174/174+24/24、UI 223/223、verify 20/20；保留原状。

### 未真机项（如实标注，不宣称已验证）

- **dsh-Go runtime / 上游 sentinel vitest / 付费长任务：NOT_RUN**。
- **v0.1.3 真机**：PASS 22/22（rc.5 kernel/Timeline、无提醒停点、finish guard、agent-factory 0.0.8、设置分组/中文名、Timeline 行隐藏均真实页面复测）。

### 权限与安全边界

- 真实 `~/.dsh` 写入/安装/升级与 `dsh web` 重启须用户批准；脚本默认只操作隔离目标；公共树不含本机路径/凭据/session UUID；历史/tags/releases 不改写。

## 许可证与致谢

项目代码：[MIT](LICENSE)。第三方声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。

WebUI 版式/文案/折叠约定参考 DSH 官方 turn-process 视图及 `dsh-claude-style` 0.23.2–0.23.5（MIT, Copyright (c) 2026 Nwflower），仅用公开 `--dsh-claude-*` CSS 属性；未拷贝源码/样式表，Sodium 与字体未使用。
