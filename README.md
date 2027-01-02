[简体中文](README.md) | [English](README.en.md)

# dsh-longer-turn（长任务常驻）

为 DeepSeek Harness（DSH **0.4.0-rc.2**）提供事件驱动的单轮长任务常驻执行与两级可折叠过程呈现。

> **最新版本：v0.2.0**（2027-01-02） · 兼容 **DSH 0.4.0-rc.2** · 完整版本历史见 [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases)

## 缘起

在 DSH 中处理持续时间较长的任务时，子代理汇报、后台任务完成、监视器触发或人工补充等外部消息到达时，上一轮对话往往已经结束，整个任务被切分成许多分散的轮次。回看过程需要跨多个轮次拼凑上下文。

`dsh-longer-turn` 将同一目标下的外部事件收拢为同一个长轮次里的内部轮次：等待期间不轮询、不消耗额外模型请求；任务完成后收起过程、只保留面向用户的最终总结，展开即可查看完整推理、工具输出与卡片记录。

## 核心能力与对比

- **按需常驻（standby → resident）**：普通单步对话零额外开销，仅在出现本轮异步等待源、显式等待请求、人工补充或 `/long-turn` 时升级为长轮次。
- **事件驱动等待与无提醒停点**：后台任务、子代理、监视器与已注册外部探测源存活期间静默停驻（零模型请求）；无等待源且末步为可见纯文本时自动收口。
- **优雅停止与断点恢复**：首次停止进入 `draining` 并输出纯文本收尾汇报，二次停止或强制停止立即中止；60 秒超时自动兜底；关键节点写入本地检查点。
- **内置费用防护时间线与两级折叠 UI**：内置修补版 Timeline 在会话停驻时暂停区间报告，失败重试采用有界指数退避（上限 15 分钟）；前端按事件收拢过程，运行与等待中保持展开，完成后自动折叠。
- **低耦合扩展协议**：通过 `registerHoldProbe(id, fn, options)`、`registerWakeSource(sourceKind)`、`registerFinishGuard(id, fn)` 与 `notifyHoldChanged(sessionId)` 对接协作插件，核心不再硬编码外部插件名。

| 维度 | 原生 DSH | 使用本插件后 |
| --- | --- | --- |
| 长任务组织 | 外部消息常拆开多个独立 turn | 同一目标的外部事件收纳进同一长轮次 |
| 过程呈现 | 工具与回复分散展示 | 外层容器统一收纳，完成后折叠保留终报 |
| 完成与停止 | 停下即结束，停止直接中止 | 常驻轮次显式收口；首次停止先收尾总结，再次强停 |
| 关闭 / 卸载 | 原生行为 | 恢复原生 `agent-loop`、Timeline 与 `ui-chat`，无残留 |

## 快速开始

**环境要求**：DSH **0.4.0-rc.2**、Node.js **≥ 22**、Python 3、`patch`；可选主题 `dsh-claude-style` 0.23.2–0.23.5。

### 1. 隔离试用（可选，不影响现有配置）

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn
bash scripts/install.sh --dsh-home /tmp/dsh-longer-turn-home --profile web --fresh-profile \
  --shadow /tmp/dsh-longer-turn-shadow --with-theme
```

### 2. 安装与启用

> [!IMPORTANT]
> 安装会写入目标 DSH profile 并可能触发热重载。建议先备份配置并确认当前没有活跃长任务，再传入 `--allow-real-profile` 确认写入真实 profile。安装完成后重启 `dsh web` 并刷新浏览器生效。

```bash
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --allow-real-profile
# 升级已有安装时附加 --upgrade
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --upgrade --allow-real-profile
```

安装器会将 `dsh-longer-turn` 排在 `@deepseek-ai/dsh-timeline` 之后，并自动检查/清理旧 profile 中 `turn-resident` 行的残留 `config:`。重启后，在 Plugins 列表应能看到 `dsh-longer-turn` 处于激活状态。

## 使用方法

### 1. 在 DSH 中日常使用

1. **正常对话**：主代理新轮次默认以 `standby` 启动，普通问答直接一步结束。
2. **自动常驻**：启动后台任务、子代理、监视器、调用合法的 `turn_resident_wait` 或收到补充消息时，当前轮次自动升级为 `resident`。
3. **显式强制**：需要让某轮次从一开始就常驻时，输入 `/long-turn <任务内容>`。
4. **结束长轮次**：调用 `turn_resident_finish`（`complete` 或 `gate`）并在下一条回复输出无工具的纯文本最终汇报；也可直接用清晰的自然语言句子提出结束本轮。
5. **停止长轮次**：第一次点击停止进入 `draining` 生成阶段性收尾汇报，第二次立即强停。

### 2. 常用设置与默认值

设置入口：Plugins → **Longer Turn**（通过 `configForms` 热生效；会话开关持久化在会话记录中）。

| 设置项 / 入口 | 默认值 | 作用域 | 说明 |
| --- | --- | --- | --- |
| 全局长轮次（`globalLongTurnEnabled`） | ON | 所有主代理 | 关闭后所有主代理立即回退原生，并拒绝 `/long-turn`；重新开启保留单会话关闭设置 |
| 会话开关 | ON | 单个会话 | 关闭后仅该会话回退原生 |
| 子代理决策协议（`subagentDecisionProtocol`） | **OFF** | DSH 子代理 | 开启后注入低打扰协议并启用 `turn_resident_lead_decision` |
| 未决自动结束（`autoFinishWhenUndecided`） | **OFF** | 主代理常驻 | 关闭时有活跃等待源则静默停驻；开启时末步为可见纯文本则自动结束（标记 `autoParkOnly` 的等待源除外） |
| 强制长轮次命令（`/long-turn`） | 命令 | 单轮强制 | 不改变持久开关；运行中同轮投递，空闲时启动强制轮次 |

完整工具、参数、内置监视与协作插件联动说明见 [docs/TOOLS.md](docs/TOOLS.md)；技术设计与契约见 [DETAIL.zh.md](plugin-package/dsh-longer-turn/docs/DETAIL.zh.md)。

### 3. 环境变量（可选）

| 环境变量 | 兼容旧名（已弃用） | 默认值 | 说明 |
| --- | --- | --- | --- |
| `LT_WAIT_RECHECK_MS` | `TR_WAIT_RECHECK_MS` | `30000` | 停驻等待源的兜底复查间隔（毫秒） |
| `LT_DRAIN_TIMEOUT_MS` | `TR_DRAIN_TIMEOUT_MS` | `60000` | 优雅停止收尾汇报超时时间（毫秒） |
| `LT_CHECKPOINT_DIR` | `TR_CHECKPOINT_DIR` | `$DSH_HOME/longer-turn/checkpoints` | 检查点落盘目录 |

## 卸载与回滚

> [!WARNING]
> 卸载或回滚前请先停止活跃长任务。请使用下方脚本操作，避免直接点击 Plugins 页面卸载导致安装器备份与侧车状态无法完整还原。

```bash
# 回滚安装器改动（默认保留未清空的 watcher-state/ 持久化数据）
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile

# 完整卸载并清除 watcher-state/
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile --purge
```

执行完成后重启 `dsh web` 并刷新浏览器，即可恢复 DSH 原生行为。

## 已知限制与兼容范围

| 项目 | 说明 |
| --- | --- |
| DSH 版本 | 精确锁定 **0.4.0-rc.2**（`engines.dsh: "0.4.0-rc.2"`，覆盖 `dsh-agent-loop`、`dsh-timeline` 与 `dsh-client-ui-chat`） |
| 协作生态 | 与 `dsh-agent-factory` ≥ **0.2.0** 通过标准探测/唤醒注册 API 联动；可选主题 `dsh-claude-style` 0.23.2–0.23.5、`@changfenhuang/dsh-genui` 0.18.2、`dsh-sentinel` 0.16/0.17 |
| 范围说明 | 聚焦阅读体验与单轮任务组织，不宣称未经实测的完成率、质量或费用改善 |

- 仅主代理/根会话启用长轮次；子代理与团队成员维持原生普通轮次（可选开启子代理决策协议）。
- 费用防护 Timeline 始终开启；由于 DSH 0.4.0-rc.2 暂无组件行锁定 API，请勿通过旧客户端或脚本手动禁用 `turn-resident-timeline`。
- `turn-resident-timeline` 与 `turn-resident-ui-chat` 为确保浏览器客户端可被加载而保留相对路径，在 Plugins 组件列表中显示原始路径属正常现象。
- **v0.2.0 实机状态**：核心模块化拆分、解耦 API 与缺陷修复均已覆盖自动化单元测试与静态校验，完整真机回归将在重启后执行。

<details>
<summary>工作原理与目录结构</summary>

- **内核补丁**：最小化修补 `@deepseek-ai/dsh-agent-loop` 0.4.0-rc.2（停驻、优雅停止、唤醒闸门与销毁监听清理）与 `@deepseek-ai/dsh-timeline` 0.4.0-rc.2（停驻暂停、有界指数退避重试与诊断信息）。
- **Host 插件**：`payload/host/turn-resident/`（模块化拆分为 `lib/{constants,prompts,utils,holds,checkpoint,drain,finish,wait,state,commands}.js` 与 `subagent-protocol.js`）及 `payload/host/turn-watcher/`。
- **客户端 UI**：`source/ui-chat/` 构建为 `payload/ui/ui-chat/lib/{index,client}.js`，提供两级过程折叠与设置页分组卡片。
- **运行时状态**：检查点与监视状态保存在 `$DSH_HOME/longer-turn/` 下。不要在 `cordis.patch.yml` 的 `turn-resident` 行写入 `config:`。

</details>

## 许可证与致谢

本项目采用 [MIT](LICENSE) 许可证。第三方声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。WebUI 版式与折叠约定参考 DSH 官方过程视图及 `dsh-claude-style`（MIT，仅使用公开 CSS 变量，未拷贝源码）。
