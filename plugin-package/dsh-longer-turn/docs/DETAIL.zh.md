# dsh-longer-turn 技术细节（v0.2.0）

## 整体架构

`dsh-longer-turn` 面向 **DSH 0.4.0-rc.2**（Node.js **≥ 22**），由四层组成：

1. **内核覆盖层（`payload/kernel/agent-loop-0.4.0-rc.2/`）**
   - 提供显式停驻状态与方法（`enableTurnResidency`、`disableTurnResidency`、`parkTurn`、`resolvePark`、`sealTurn`）、`setStopHandler`、`setWakeGate` 与 `forceCancel`。
   - 派发 `agent/parked`、`agent/unparked` 与 `agent/stop-forced` 事件。
   - 在 agent 销毁阶段调用 `parkInboxOff()` 释放监听，避免内存泄漏。
   - 在 `stopHandler` 明确返回 `"native"` 时不触发强制中止。

2. **内置防护时间线（`payload/kernel/timeline-0.4.0-rc.2/`）**
   - 在 `dsh.profile.bundles` 中排在 `@deepseek-ai/dsh-timeline` 之后时，禁用 `timeline-experimental` 并挂载防护版本。
   - 当 `agent.getTurnResidency().parked === true` 时暂停区间报告调度。
   - 失败重试采用有界指数退避（1、2、4、8 分钟，上限 15 分钟），并在 `agent/unparked`、`turn/start` 与空闲切换时重置计数。
   - 在异常结束时记录 `finishKind`、`usage`、`maxTokens` 与响应字节数。
   - 在 `cordis.patch.yml` 中保持相对路径，确保 DSH 正确加载浏览器客户端。

3. **Host 插件（`payload/host/`）**
   - `turn-resident/index.js`：编排入口，接线 Cordis 事件、`turnResident` 服务、Typert 远程方法（`state`、`setEnabled`、`stop`）、`subagent-protocol.js` 与销毁清理。
   - `turn-resident/lib/constants.js`：`Config` schema、记录类型与 `LT_*` 环境变量读取（兼容旧 `TR_*` 并单次告警）。
   - `turn-resident/lib/prompts.js`：静态 `MAIN_POLICY_PROMPT`、停止/自然结束提示、消息来源白名单与子句级自然结束检测。
   - `turn-resident/lib/utils.js`：通用工具函数、会话头判断、后代会话遍历与 `collectPendingHolds`。
   - `turn-resident/lib/holds.js`：元数据驱动的等待源探测与唤醒源注册表（`alwaysOwned`、`autoParkOnly`）。
   - `turn-resident/lib/checkpoint.js`：原子检查点读写、恢复上下文生成与重启扫描。
   - `turn-resident/lib/drain.js`：优雅停止、超时兜底、幂等强停记账与过期唤醒抑制。
   - `turn-resident/lib/finish.js`：当前轮次账本摘要、完成守卫、显式完成与纯文本自动收口。
   - `turn-resident/lib/wait.js`：等待意图生命周期、复查/超时定时器、静默停驻、空唤醒计数与 `notifyHoldChanged`。
   - `turn-resident/lib/state.js`：会话状态、热配置更新（保留 `turnOpen`）、升级与事件投递。
   - `turn-resident/lib/commands.js`：来源分类、自然结束、`/long-turn`、工具注册与 `session/event` 处理（过滤流式/遥测/压缩事件避免热路径全量扫描）。
   - `turn-watcher/`：持久化监视服务（`watch_{create,list,cancel,status}`）与 `dsh-sentinel` 0.16/0.17 兼容层；`followupRestorers` 使用 `Map` 并在 `agent/disposed` 时清理。

4. **客户端 UI（`source/ui-chat/` → `payload/ui/ui-chat/`）**
   - 两级过程折叠：已完成轮次默认折叠，运行中与等待中保持展开。
   - 隐藏内部提示消息（如 `user-end` 与历史压缩摘要），设置页提供分组卡片。
   - 在 `cordis.patch.yml` 中保持相对路径，确保浏览器客户端正常注册。

## 扩展契约（`turnResident` 服务）

```js
// 注册等待源探测（返回清理函数）
const disposeProbe = turnResident.registerHoldProbe('my-plugin', ({ agent, session, sessionId, state }) => {
  return pending ? 'pending' : null
}, {
  alwaysOwned: false,   // 为 true 时即使存在于 turn 基线中也视为本轮归属
  autoParkOnly: false,  // 为 true 时即使开启 autoFinishWhenUndecided 仍保持静默停驻
})

// 注册外部唤醒源类型（返回清理函数）
const disposeWake = turnResident.registerWakeSource('my-relay')

// 注册完成守卫（返回清理函数）
const disposeGuard = turnResident.registerFinishGuard('my-guard', async (input) => {
  return { allow: true } // 或 { allow: false, code, message }
})

// 通知宿主外部等待源状态变化
turnResident.notifyHoldChanged(sessionId)
```

## 配置与持久化

- 热更新设置（条目 id 为 `turn-resident`）：`globalLongTurnEnabled`（默认 `true`）、`subagentDecisionProtocol`（默认 `false`）、`autoFinishWhenUndecided`（默认 `false`）。
- 严禁在 `cordis.patch.yml` 的 `turn-resident` 行写入 `config:`；默认值由 Host schema 提供。
- 运行时状态位于 `$DSH_HOME/longer-turn/`（`checkpoints/` 与 `watcher-state/`）。
- 环境变量：`LT_WAIT_RECHECK_MS`、`LT_DRAIN_TIMEOUT_MS`、`LT_CHECKPOINT_DIR`（旧名 `TR_*` 暂保留回退并输出单次弃用提示）。

## 打包边界

- `scripts/sync-plugin-package.py` 仅将运行时文件同步至 `plugin-package/dsh-longer-turn/payload/`（排除上游 `src/`、`*.map`、`lib/types/`、`docs/preview*.svg` 与说明文档）。
- `manifest.json` 仅追踪运行时 bundle 文件与核心补丁。
