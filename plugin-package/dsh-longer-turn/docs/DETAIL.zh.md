# dsh-longer-turn

事件驱动的常驻单轮执行与可折叠过程收纳（DSH 0.3.0-rc.3）。

这个 bundle 把三部分作为一个可在 Plugins 页面管理的条目一起安装：

- **常驻单轮内核覆盖** — 用打过补丁的构建替换内置 `agent-loop` 行：所有 `agent/turn-stopping` 监听器结算后显式进入 parked 阶段，靠 inbox 事件唤醒，等待期间零模型请求、无定时器、无阻塞工具调用。
- **Host 插件** — `turn-resident`（parked 生命周期、事件入口、输出台账、`turn_resident_*` 工具、最终报告协议）与 `turn-watcher`（file/directory/process/port/command/HTTP/time/webhook watcher 及 sentinel 0.16/0.17 兼容层）。
- **重建的 `ui-chat`** — 每条响应的过程条目与整轮外层收纳。折叠时所有过程节点保持挂载（`hidden="until-found"`，包括 GenUI 卡片与表格），展开后交互状态完整；轮次结束且有合格最终报告时，只保留最终报告、人工消息以及停止/失败/降级提示。

## 在 Plugins 页面管理

安装后 `dsh-longer-turn` 会出现在侧栏 **Plugins** 的 **Installed plugins** 列表中，显示标题、描述与组件行。关闭该 bundle 会移除 bundle 层并恢复内置 `agent-loop`/`ui-chat` 行；重新开启即恢复完整功能。组件行 `turn-resident-agent-loop`、`turn-resident`、`turn-watcher`、`turn-resident-ui-chat` 支持常规的行开关与插件管理 API。

常驻模式默认按会话关闭。用 `turn_resident_enable` 开启，或在 profile 的 `turn-resident` 行配置 `autoEnable: true`。任务完成时调用 `turn_resident_finish`，随后按两步式最终报告执行：(1) 调用 `turn_resident_report_submit` 提交 `coveredSteps`/`unresolved`（不带报告正文）；(2) 下一个 assistant 响应以纯文本、无工具调用写出完整可见最终报告。Host 校验覆盖并在该纯文本边界封口。这使最终报告在 dsh-Go 移动端保持在折叠过程之外（仅行为兼容，不拷贝、不修改 dsh-Go 代码）。

## v0.0.3：外层任务容器、统计、滚动与会话开关

- 每个符合条件的 turn 有可点击的任务容器头部，显示真实状态（运行中/等待中/已完成/失败/已停止）与来自 `turn/start`/`turn/end` 事件的总耗时；收起时头部仍可见，最终报告、人工消息与停止/错误/降级提示保持在外层之外。
- 过程顶部累计统计与每个内部轮次底部统计使用统一口径，来自真实 session/ledger 记录：`rounds`、`thinking`、`output`、`tool` 调用与 `record` 条目。每条记录只归属一个轮次，外层累计等于各轮之和。
- 每个内部轮次的过程体有最大高度上限、独立滚动条与上下渐变遮罩。折叠轮次只折叠思考/工具/过程行；该轮可见的 assistant 输出文本与页脚统计保持可见。只有外层折叠才隐藏全部过程。
- 输入框下方右对齐的会话级开关只控制当前会话的本插件功能；默认开启，持久化为 session log 的 `plugin:turn-resident/setting` 记录，按会话独立并在刷新、切换会话与宿主重启后保持。开启不会自动进入常驻模式；关闭为 fail-open（parked turn 按原生方式关闭，后续常驻/watcher/sentinel 处理被拒绝或忽略，原生 DSH 不受影响）。
- 移除用户提示词左侧与收起后的过程/状态行和最终报告之间的装饰竖线。

## 兼容与回滚

钉住 DSH 0.3.0-rc.3 与重建的 `@deepseek-ai/dsh-client-ui-chat` 0.3.0-rc.3。安装脚本会备份 profile 清单与补丁，回滚时恢复备份并移除暂存包。真实 profile 的变更通过 DSH 的 profile reload/HMR 生效；未开启 HMR 时重启生效。
