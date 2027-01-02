# dsh-longer-turn 工具指南

> 适用版本：**v0.2.0** · 兼容 **DSH 0.4.0-rc.2**（Node.js **≥ 22**）
> 一句话说明：帮助你快速看懂 `dsh-longer-turn` 提供的工具、斜杠命令、协作插件联动与自动行为。

## 工具总表

| 中文名 | 调用名 | 使用者 | 一句话作用 | 来源 |
| --- | --- | --- | --- | --- |
| 结束长轮次 | `turn_resident_finish` | 主代理 | 宣布任务完成或遇到重大闸门，并用下一段纯文本输出最终总结 | 本插件 |
| 声明等待 | `turn_resident_wait` | 主代理 | 明确等待存活来源、用户回复或一次定时检查点 | 本插件 |
| 查看长轮次状态 | `turn_resident_status` | 主代理、排查者 | 只读查看当前长轮次阶段、等待信息与账本摘要 | 本插件 |
| 上报重大闸门 | `turn_resident_lead_decision` | 子代理 | 将需拍板的事项合成一条消息发回主代理（需开启子代理协议） | 本插件 |
| 创建监视 | `watch_create` | 主代理、子代理 | 在条件变化时唤醒当前会话（文件/进程/端口/命令/HTTP/定时/Webhook） | 本插件 |
| 查看监视列表 | `watch_list` | 主代理、子代理 | 查看当前会话已注册的监视与触发状态 | 本插件 |
| 取消监视 | `watch_cancel` | 主代理、子代理 | 按编号取消一条监视 | 本插件 |
| 查看监视状态 | `watch_status` | 主代理、排查者 | 查看监视服务、哨兵兼容层与待送达事件状态 | 本插件 |
| 强制长轮次命令 | `/long-turn` | 人工 | 强制本轮（或下一条消息）按常驻长轮次运行 | 本插件 |

## 本插件提供的工具

### 1. 结束长轮次（`turn_resident_finish`）

- **用途与使用者**：主代理在**常驻（`resident`）**长轮次中宣布任务已完成或需用户拍板。普通待机轮次（`standby`）直接回复即可，无需调用。
- **常用参数与默认**：
  - `outcome`（必填）：`"complete"`（任务已完成）或 `"gate"`（遇到需拍板的重大闸门）。
  - `detach`（可选，默认 `false`）：为 `true` 时忽略仍存活的等待源并收尾（不会取消或杀掉后台任务）。
  - `reason`（可选）：简短原因说明。
- **效果与返回**：调用后进入 `finalizing` 状态，返回包含当前长轮次账本摘要（`ledgerDigest`）的对象。**下一条回复必须是无工具调用的纯文本最终汇报**，否则本轮将按失败回退（`finish-summary-rejected`）。
- **边界与注意**：协作插件注册的 `registerFinishGuard` 会在此调用内按序校验；拒绝时返回普通工具结果，不中断会话。

### 2. 声明等待（`turn_resident_wait`）

- **用途与使用者**：主代理需要等待特定存活来源、用户回复或一次性定时检查点。若在 `standby` 轮次调用且参数合法，会先将当前轮次升级为 `resident` 再停驻。
- **常用参数与默认**：
  - `sources`（可选）：当前存活等待源列表（如 `job:<id>`、`subagent:<sessionId>`、`watcher:<id>`、`sentinel`、`watcher-events`、`probe:<id>`）。
  - `awaitUser`（可选，默认 `false`）：等待用户下一条消息。
  - `timeoutMs`（可选）：一次性定时检查点毫秒数（上限 7 天）。
  - `reason`（可选）：简短等待原因。
- **效果与返回**：至少需要一个有效唤醒路径（存活来源、`awaitUser: true` 或正数 `timeoutMs`）；无效请求或不存在的来源会被直接拒绝且不升级轮次。停驻期间零轮询、零模型请求。

### 3. 查看长轮次状态（`turn_resident_status`）

- **用途与使用者**：主代理或排查者只读查询当前会话的 `mode`、`phase`（`standby`/`active`/`parked`/`finalizing`/`draining`）、存活等待源、停止/检查点状态与 `ledgerDigest`。
- **常用参数**：无。

### 4. 上报重大闸门（`turn_resident_lead_decision`）

- **用途与使用者**：仅限子代理/子会话在开启 `subagentDecisionProtocol` 后使用，用于将重大闸门一次性批量发回主代理。
- **常用参数**：`context`（必填）、`options`、`recommendation`、`smallDecisions`、`reason`。
- **边界与注意**：默认关闭（`subagentDecisionProtocol: false`），关闭时返回 `{ delivered: false, reason: "disabled" }`。

### 5. 内置监视工具（`watch_create` / `watch_list` / `watch_cancel` / `watch_status`）

- **`watch_create`**：注册持久监视（`kind` 支持 `file`/`directory`/`process`/`port`/`command`/`http`/`time`/`timeout`/`webhook`），必填 `kind`、`target`、`note`；可选 `pattern`、`interval_ms`（默认 `1000`）、`max_fires`（默认 `1`）、`cooldown_ms`、`timeout_ms`、`expires_at`。
- **`watch_list`**：列出活跃监视（`include_inactive: true` 包含已停用/已取消）。
- **`watch_cancel`**：按 `id` 取消本会话的一条监视。
- **`watch_status`**：查看监视服务、`sentinelCompat` 状态与待送达事件。

## 斜杠命令（人工入口）

### `/long-turn` — 强制长轮次

- **用途**：让当前或下一条消息强制按常驻长轮次运行，不修改持久会话开关。
- **用法**：
  - `/long-turn <任务内容>`：运行中时直接作为普通消息同轮投递并升级；空闲时启动一轮强制长轮次。
  - `/long-turn`（不带内容）：为当前会话预置一次强制标记，下一条普通消息按长轮次运行。
- **边界**：全局开关 `globalLongTurnEnabled` 关闭时或子会话中调用会被拒绝。

## 自动发生的行为（无需调用）

1. **按需升级（`standby` → `resident`）**：主代理新轮次先进入 `standby`；出现本轮异步等待源、合法 `turn_resident_wait`、人工补充或已注册外部唤醒源时自动升级。
2. **停手时无提醒收口**：有本轮归属的存活等待源时静默停驻（若开启 `autoFinishWhenUndecided` 且末步为可见纯文本，则自动结束，标记 `autoParkOnly` 的探测源除外）；无等待源且末步为可见纯文本时自动按 `implicit-complete` 结束。
3. **优雅停止（`draining`）**：首次点击停止进入 `draining` 并引导模型输出纯文本阶段收尾汇报；60 秒超时（可由 `LT_DRAIN_TIMEOUT_MS` 调整）自动兜底强制中止；二次停止立即强停。
4. **检查点与压缩保护**：在关键轮次边界原子写入 `$DSH_HOME/longer-turn/checkpoints/<sessionId>.json`；上下文压缩后不自动注入额外唤醒消息，早期工作通过工具结果中的 `ledgerDigest` 供汇总引用。
5. **时间线费用防护**：内置修补版 Timeline 在会话处于 `parked` 时暂停区间报告；失败重试采用有界指数退避（上限 15 分钟），并在 `agent/unparked` 时重置重试状态。

## 常用配合工具

| 工具 / 来源 | 调用名 | 与本插件的联动关系 |
| --- | --- | --- |
| DSH 自带后台任务 | `bash`、`job_output`、`job_list`、`job_kill` | 分离运行的后台任务会作为 `job:<id>` 等待源（前景 `attached` 任务不会） |
| DSH 自带子代理 | `subagent`、`subagent_fork`、`send_message`、`wait_agent`、`list_agents` | 运行中子代理作为 `subagent:<sessionId>` 等待源；结果回到当前长轮次 |
| DSH 自带提问卡片 | `ask_user_question` | 任务初期遇重大分叉时优先使用提问卡片向用户确认 |
| `dsh-sentinel`（可选） | `sentinel_watch`、`sentinel_list`、`sentinel_cancel` | 兼容 0.16/0.17 侧车触发，待送达批次计为 `sentinel` 等待源 |
| `dsh-agent-factory` ≥ 0.2.0（可选） | 跨会话桥接与成本闸门 | 通过 `registerHoldProbe(..., { alwaysOwned, autoParkOnly })` 与 `registerWakeSource` 接入 |

## 相关设置与开关

| 设置项 | 默认值 | 作用域 | 开启 / 关闭效果 |
| --- | --- | --- | --- |
| 全局长轮次（`globalLongTurnEnabled`） | 开 | 所有主代理 | 关闭后立即回退原生并拒绝 `/long-turn` |
| 会话开关 | 开 | 单个会话 | 关闭后仅该会话回退原生 |
| 子代理决策协议（`subagentDecisionProtocol`） | **关** | DSH 子代理 | 开启后注入低打扰协议并启用 `turn_resident_lead_decision` |
| 未决自动结束（`autoFinishWhenUndecided`） | **关** | 主代理常驻 | 关闭时静默停驻；开启时无 `autoParkOnly` 等待源且末步纯文本则自动结束 |

> 修改位置：Plugins → **Longer Turn**（热生效；单会话开关持久化在会话记录中）。

## 常见问题

**问：为什么结束长轮次后后台任务或监视器还在运行？**
答：`turn_resident_finish` 只结束当前对话轮次，不会取消或终止已启动的后台任务、监视器或哨兵；它们触发时会唤醒新的轮次。如需终止，请显式调用 `job_kill` 或 `watch_cancel`。

**问：为什么普通单句问答没有出现折叠容器？**
答：普通单步问答运行在 `standby` 模式下，直接按原生 DSH 一步结束，零额外开销。

**问：其他插件如何接入等待源或唤醒源？**
答：使用 `turnResident.registerHoldProbe(id, fn, { alwaysOwned?, autoParkOnly? })` 与 `turnResident.registerWakeSource(sourceKind)`，两者均返回清理函数；完整契约见 [DETAIL.zh.md](../plugin-package/dsh-longer-turn/docs/DETAIL.zh.md)。

## 相关文档

- 插件首页：[README.md](../README.md) · [README.en.md](../README.en.md)
- 技术细节：[DETAIL.zh.md](../plugin-package/dsh-longer-turn/docs/DETAIL.zh.md) · [DETAIL.md](../plugin-package/dsh-longer-turn/docs/DETAIL.md)
- 发布说明：[GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases)
