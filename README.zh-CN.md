[中文](README.zh-CN.md) | [English](README.md)

# DSH Turn-Resident

**v0.0.2** — 面向 DeepSeek Harness（DSH）的事件驱动常驻单轮与可折叠过程呈现。

这个项目让长任务始终停留在**同一个 DSH turn** 中，同时持续接收子代理、后台 job、人工、自建 watcher 和 sentinel 事件。等待由宿主事件驱动：不轮询、不注入模型心跳、不冻结会话、也不靠一个悬置的 tool call 维持 turn。WebUI 把中间思维链、文本、工具产出、GenUI 交互卡片和文本化表格收进带缩进的过程区；每个响应输出完毕后收起，整轮取得合格最终报告后外层收起，只留下最终报告。

固定基线：**DSH 0.3.0-rc.2**。可选视觉适配：**dsh-claude-style 0.23.2**。

## 特性

- **跨小时、跨天保持同一 turn**。等待期间 turn 保持打开；输入与事件在宿主内唤醒同一 turn。只有显式完成、用户取消/关闭、插件卸载或致命错误才会收尾。
- **事件驱动，空闲零模型调用**。parked 等待不使用定时器，不调用模型；30 小时虚拟时钟测试验证等待期间模型请求数为 0。
- **所有事件来源**。人工排队/插话、子代理消息与结算、后台 job、Host watcher（文件/目录、进程、端口、命令、HTTP、时间/超时、webhook）和 sentinel。事件来源原样保留，重试幂等。
- **显式完成协议**。`turn_resident_finish` 进入最终报告阶段；模型写出覆盖输出台账中每个产出步骤的正常可见报告，然后调用 `turn_resident_report_submit`。合格的最终报告是 turn 最后一条 assistant 消息，后面不会再有 assistant 步骤或遗留输入；缺项会在同一 turn 内退回修订。
- **WebUI 两级折叠**。常驻 turn 的每个响应条目有来源/时间/状态头部；该条输出结束后收起、可手动展开。turn 取得合格报告并以 `completed` 结束后，外层过程收起，最终报告、人工消息以及停止/错误/降级提示继续可见。符合条件的普通轮次完成时默认也使用同一外层收纳，内部保留原生步骤分组。节点保持挂载，GenUI 交互状态在折叠/展开间保留；流式思维链、文本、工具、GenUI 卡片和表格仍由 DSH 原生节点与主题渲染。
- **兼容 `dsh-claude-style`**。条目和普通轮次折叠内的思维链、工具行保留原生步骤分组，继续使用 `dsh-claude-style` 的收纳框，而不会被平铺。常驻外层控件使用主题令牌（含 `--dsh-claude-chip`、动效/缓动与 reduced-motion 行为），其他主题回退到宿主令牌。支持明暗、六套配色、窄屏、键盘导航和浏览器查找揭示。
- **诚实恢复**。parked 是进程内状态。宿主重启后恢复 watcher 与未处理事件，旧 turn 由带可见降级说明的新 turn 接替，不会伪装成同一 turn。

## 安装原理（这是补丁组合包，不是一个纯单包插件）

DSH 0.3.0-rc.2 没有公开 API 能在不阻塞 `agent/turn-stopping` 的前提下停驻 turn，也没有可改变整轮折叠语义的扩展槽。因此本项目通过 `scripts/install.sh` 一起安装三部分：

1. **Host 插件** — `turn-resident`（parked 生命周期、事件入口、输出台账、完成协议、控制工具）与 `turn-watcher`（watcher、sentinel 兼容）。
2. **最小内核补丁** — `@deepseek-ai/dsh-agent-loop@0.3.0-rc.2`，在所有 `turn-stopping` 监听器结算之后增加显式 parked 阶段。
3. **重建的 `@deepseek-ai/dsh-client-ui-chat@0.3.0-rc.2`**，加入常驻折叠层。

运行 `scripts/install.sh` 会把它们加到 DSH **profile** 中，用覆盖项替换内置的 `agent-loop` 与 `ui-chat`；不会修改全局 DSH 安装。普通地把一个仅 Host 的包做 `dsh plugin install` **不会**改造内核或 WebUI，这正是需要安装脚本的原因。所有内容都锁定版本、可回滚。

> **注意**：修改正在运行的 DSH profile 会触发 DSH 热重载插件，可能中断进行中的 turn。请在当前没有长任务运行时安装或回滚。

## v0.0.2 变更

- 真 profile 安装把重建 UI 挂在 entry id `turn-resident-ui-chat` 下；Chat 客户端现在同时从该表单和上游 `ui-chat` 解析设置。这修复了静默回退到 detailed 视图的问题，恢复 profile 安装中的 `transcriptView`、`collapseTiming`、`performanceUsage` 与 `dsh-claude-style` 折叠。
- 常驻条目和普通轮次扩展收纳内继续启用原生步骤分组，思维链/工具行经 `dsh-claude-style` 收纳框呈现。符合条件的普通轮次只显示外层收纳和原生步骤组，不再出现合成的逐步骤条目标题。
- `residentProcess` 默认值改为 `extended`。安装脚本仅在 profile 尚未显式配置时补齐 `transcriptView: standard`、`collapseTiming: completion`、`performanceUsage: detailed` 与 `residentProcess: extended`。
- 可选的 sentinel 兼容补丁已提交上游：[fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23)（开放中，尚未合并）。

## 安装

前置：DSH 0.3.0-rc.2、Node.js ≥ 20、Python 3。可选：`dsh-claude-style` 0.23.2 以获得主题化呈现。

```bash
git clone https://github.com/Turroise/dsh-turn-resident.git
cd dsh-turn-resident

# 安装到真实 DSH profile（会先备份）。
# 如果 npm root -g 能解析到 @deepseek-ai/dsh，可省略 --dsh-install。
bash scripts/install.sh \
  --dsh-home "$HOME/.dsh" --profile web \
  --allow-real-profile
```

然后重启 `dsh web`（若 DSH 跑在宿主终端，请在宿主执行）并刷新浏览器。如果 DSH 自行热加载了 profile，请在长任务运行前避开这一步。

安装器会写入：

- 运行时与 watcher 状态：`~/.dsh/turn-resident/`
- `package.json` 与 `cordis.patch.yml` 的备份：`~/.dsh/profiles/web/backups-turn-resident/<timestamp>/`
- `~/.dsh/profiles/web/cordis.patch.yml` 末尾的一段生成配置

### 先在隔离环境试用

```bash
bash scripts/install.sh \
  --dsh-home /tmp/dsh-resident-home --profile web \
  --fresh-profile --shadow /tmp/dsh-resident-shadow \
  --with-theme
```

`--shadow` 生成一个使用重建后 `ui-chat` 的一次性 DSH 运行时；`--fresh-profile` 使用最小 profile。此模式不触碰真实 profile。

## 开启常驻模式

常驻模式**按会话默认关闭**。

- 在会话中让代理调用 `turn_resident_enable`（工具：`turn_resident_enable`、`turn_resident_disable`、`turn_resident_status`）。任务真正完成时调用 `turn_resident_finish`，随后模型生成可见最终报告并调用 `turn_resident_report_submit`。
- 或在生成的 profile patch 中给 `turn-resident` 插件配置加 `autoEnable: true`，让新会话自动进入常驻。

代理可用的 watcher 工具：`watch_create`、`watch_list`、`watch_cancel`、`watch_status`。

`residentProcess` 默认值为 `extended`，符合条件的普通已完成轮次也会使用外层收纳（内部保留原生步骤分组）。若要让普通轮次与中断轮次保持 DSH 原生展示，在 `turn-resident-ui-chat` 插件配置中设为：

```yaml
residentProcess: resident
```

## Sentinel 与 watcher

内置 watcher 服务在 Host 侧运行，并通过同一事件入口唤醒常驻 turn。对于 sentinel：

- 活动的未打补丁 `dsh-sentinel`（0.16）通过 sidecar（`$DSH_HOME/sentinel.jsonl`）；兼容层把常驻触发送入当前 turn，并抑制重复的 idle followup。
- 使用打补丁的 sentinel（0.17）时，兼容层自动停用自身投递，避免双投。上游可选补丁位于 `payload/optional/`；上游 PR 已开放：[fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23)。
- watcher 事件在投递前先持久化稳定 ID，重试不会重复消费。

## 回滚 / 卸载

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

回滚会恢复备份的 profile 文件并移除本包运行时，同时保留备份目录。之后重启 `dsh web`（若只改了客户端资源则刷新即可）。

## 仓库结构

```
payload/
  host/turn-resident/           Host 核心插件
  host/turn-watcher/            watcher 与 sentinel 兼容
  kernel/                       agent-loop 0.3.0-rc.2 覆盖文件与补丁
  ui/ui-chat/                   重建后的客户端包与 UI 补丁
  optional/                     可选 sentinel 补丁（上游 PR #23 待合并）
source/ui-chat/                 修改后的 ui-chat TypeScript/CSS 源码
scripts/
  install.sh  rollback.sh  make-shadow.mjs  make-manifest.py  build-ui.mjs
manifest.json                   固定版本与文件哈希
LICENSES/  THIRD_PARTY_NOTICES.md
```

## 已知限制

- 锁定 **DSH 0.3.0-rc.2**；DSH 升级后需要重新生成内核补丁与 UI 覆盖。
- parked 无法跨宿主进程重启保留；恢复会创建一个带可见说明的新 turn。
- `dsh-claude-style` 是可选的；未安装时控件回退到宿主令牌。
- sentinel 可选兼容补丁已在上游提出 [fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23)；合并前仍随 `payload/optional/` 提供。
- v0.0.2 是 profile 补丁组合包，不是可独立安装的单包插件；详见“安装原理”。

## 验证

实现已在隔离 DSH home 中用脚本模型和无头 Chromium 验证：30 小时虚拟时钟下保持单 turn 且等待期零模型调用，人工/子代理/job/watcher/sentinel 事件矩阵，真实 `dsh-genui` 与真实 `dsh-claude-style` 集成，内核与 UI 自动化套件，以及端到端安装/回滚冒烟。上述测试未修改真实 profile。

## 许可证

项目代码：[MIT](LICENSE)。上游声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。
