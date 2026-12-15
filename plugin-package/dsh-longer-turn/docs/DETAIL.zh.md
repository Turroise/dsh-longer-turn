# dsh-longer-turn

事件驱动的常驻单轮执行与可折叠过程收纳（DSH 0.3.0-rc.2）。

这个 bundle 把三部分作为一个可在 Plugins 页面管理的条目一起安装：

- **常驻单轮内核覆盖** — 用打过补丁的构建替换内置 `agent-loop` 行：所有 `agent/turn-stopping` 监听器结算后显式进入 parked 阶段，靠 inbox 事件唤醒，等待期间零模型请求、无定时器、无阻塞工具调用。
- **Host 插件** — `turn-resident`（parked 生命周期、事件入口、输出台账、`turn_resident_*` 工具、最终报告协议）与 `turn-watcher`（file/directory/process/port/command/HTTP/time/webhook watcher 及 sentinel 0.16/0.17 兼容层）。
- **重建的 `ui-chat`** — 每条响应的过程条目与整轮外层收纳。折叠时所有过程节点保持挂载（`hidden="until-found"`，包括 GenUI 卡片与表格），展开后交互状态完整；轮次结束且有合格最终报告时，只保留最终报告、人工消息以及停止/失败/降级提示。

## 在 Plugins 页面管理

安装后 `dsh-longer-turn` 会出现在侧栏 **Plugins** 的 **Installed plugins** 列表中，显示标题、描述与组件行。关闭该 bundle 会移除 bundle 层并恢复内置 `agent-loop`/`ui-chat` 行；重新开启即恢复完整功能。组件行 `turn-resident-agent-loop`、`turn-resident`、`turn-watcher`、`turn-resident-ui-chat` 支持常规的行开关与插件管理 API。

常驻模式默认按会话关闭。用 `turn_resident_enable` 开启，或在 profile 的 `turn-resident` 行配置 `autoEnable: true`。任务完成时调用 `turn_resident_finish`，写出覆盖整轮输出台账的最终报告，再调用 `turn_resident_report_submit`。

## 兼容与回滚

钉住 DSH 0.3.0-rc.2 与重建的 `@deepseek-ai/dsh-client-ui-chat` 0.3.0-rc.2。安装脚本会备份 profile 清单与补丁，回滚时恢复备份并移除暂存包。真实 profile 的变更通过 DSH 的 profile reload/HMR 生效；未开启 HMR 时重启生效。
