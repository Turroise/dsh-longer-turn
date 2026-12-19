[简体中文](README.md) | [English](README.en.md)

# DSH Longer Turn（长任务常驻）

面向 DeepSeek Harness（DSH 0.3.0-rc.4）的事件驱动常驻单轮与可折叠任务容器呈现。

> **当前发布版本：v0.0.7**（2026-12-20；更新日志与各版本说明只在 [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases) 维护；本仓库不再嵌入或维护 changelog）。

## 为什么需要此插件

在 DSH 中，一旦有外部消息到来（子代理回报、后台 job 完成、watcher / sentinel 事件、人工插话等），当前 turn 往往已经结束。于是一个原本连续的长任务会被切成很多个彼此独立的 turn：每次事件都可能开启新 turn，过程分散在各处。

这带来两个直接问题：

- **人的阅读与复核注意力成本高**：回看任务时要跨很多 turn 拼凑前因后果，过程与结论分散；
- **主代理的工作流被打断**：执行、等待、继续、收尾不在同一个连续的外层轮次里组织。

DSH Longer Turn 把同一用户目标下由外部消息触发的多个轮次，**收纳为同一个长轮次中的内部轮次（round）**：

- 长任务始终属于**同一个外层 DSH turn**，内部按触发来源分为多个内部轮次；等待由宿主事件驱动，不轮询、不注入心跳、不冻结会话；
- 任务目标完成时，主代理调用插件提供的结束工具 **`turn_resident_finish`**，随后输出最终纯文本总结；
- 最终总结综合**全部内部轮次**的结果与交付物；过程被收起，只保留最终报告，用户可点击展开回看全部中间记录（思维链、文本、工具产出、genUI 卡片、表格等），折叠只改变呈现，不卸载节点、不丢交互状态。

## 范围声明

- 本插件聚焦于**降低人工阅读与回看成本、改善主代理会话的工作流**：把被外部消息切碎的轮次组织成一个外层长轮次，并在完成后总结、收纳、可展开回看。
- 插件提供**开关**（会话级开关与 Plugins 设置页的全局长轮次开关），由用户自行选择是否启用；关闭时恢复 DSH 原生行为。
- 本插件**不声明**提升任务完成率、交付物质量或节省费用。它改变的是长任务的轮次组织与呈现方式，不改变模型能力，也不替代人的判断。

## 基线

固定基线：**DSH 0.3.0-rc.4**，其中 `@deepseek-ai/dsh-agent-loop` 与 `@deepseek-ai/dsh-client-ui-chat` 均锁定 **0.3.0-rc.4**。可选视觉适配：**dsh-claude-style 0.23.2/0.23.3/0.23.4**。可选测试集成：**@changfenhuang/dsh-genui 0.18.2**。

离线与真机验证（v0.0.7 已发布）：UI **195/195**、Host **595/595**（含 report-structure 31/31）、watcher **142/142**；真实 3080 验收 **70/70** + 真实设置页验收 **18/18**（复用同一既有会话，无新会话）。**最新已发布版本为 v0.0.7；v0.0.6 为前一发布。**

## 特性

- **跨小时、跨天保持同一 turn**。等待期间 turn 保持打开；输入与事件在宿主内唤醒同一 turn。只有显式完成、用户取消/关闭、插件卸载或致命错误才会收尾。
- **事件驱动，空闲零模型调用**。parked 等待不使用定时器，不调用模型；30 小时虚拟时钟测试验证等待期间模型请求数为 0。
- **所有事件来源**。人工排队/插话、子代理消息与结算、后台 job、Host watcher（文件/目录、进程、端口、命令、HTTP、时间/超时、webhook）和 sentinel。事件来源原样保留，重试幂等。
- **显式完成与最终总结（主代理 finish-only）**。主代理/root 会话在长轮次 ON/auto/forced 下，普通无工具回复/模型停点不再结束外层 turn；只有显式调用 `turn_resident_finish`（`outcome: complete` 或 `gate`），并在下一 assistant 响应中输出**纯文本、无任何工具调用**的最终总结后才结束。最终总结综合全部内部轮次的结果/交付物（或 gate 说明）。未调用 finish 时 Host 在同一 turn 注入轻量提醒，连续 3 次后 fail-open 结束并记录 `finish-reminder-limit`；final 后若仍调用工具会被拒绝并退回，超过 3 次拒绝同样 fail-open。`detach` 只忽略剩余 holds，不跳过最终总结。初始重大闸门可先用官方 `ask_user_question` 提问卡片并在回答后继续同一长轮次；执行中遇重大闸门可用 `outcome: gate` 结束本轮并在最终总结说明闸门、选项、推荐与已做小决策。手动 resident 模式仍保留 `turn_resident_report_submit` + 纯文本的两步式覆盖校验（dsh-Go 兼容）；自动 finish 直接以纯文本最终总结封口。
- **Plugins 设置页两个开关**（configForms entry `turn-resident`，Host volatile 配置，保存立即生效）：**全局长轮次开关** `globalLongTurnEnabled`（默认开启）——OFF 为 master gate，所有主代理会话禁用、parked turn 按原生 fail-open 结束、`/long-turn`/enable 被拒绝；重新 ON 时恢复主代理默认 auto（会话级 opt-out 保留；已在 fail-open 中结束的 turn 不复活）。**子代理决策协议开关** `subagentDecisionProtocol`（默认开启）——仅作用于子会话：注入轻量决策协议提示，并启用 `turn_resident_lead_decision`；OFF 时不注入、工具返回 disabled。
- **仅主代理（root/main）会话**：子代理/子会话（`origin:'subagent'`、`delegationDepth>0` 或 parentSession 链；AgentTeams 成员属子会话）不进入主代理 auto/forced/finish-only 规则，只运行普通原生 turn 并接收子代理协议提示；主代理等待仍把 live 子会话计为 owned hold。
- **子代理自主决策协议**：默认开启的子会话系统指引要求小决策自行决定并记录选项、选择与理由，不逐问题/逐状态 ping 主代理；仅真正重大闸门时通过 `turn_resident_lead_decision` 向主代理发送一条以 `[NEED_LEAD_DECISION]` 开头的批量消息（上下文、选项、推荐、已自行决定的小项）；父主代理在 open turn 时以同 turn 下一步接收（`steer`），空闲时 `followup` 新 turn；无父会话/父非 live 时明确返回未投递。主代理系统提示同步提醒派工时要求子代理遵循该协议。
- **dsh-Go 移动端最终报告外露兼容**：两步式协议同时修复最终报告在 dsh-Go 客户端被收进折叠过程的问题。普通模型没有 provider `final_answer` 签名时，dsh-Go 只有在最后一条含正文的 assistant 消息之后没有任何工具/助手行时，才按位置把它视为最终回答；旧协议在同一响应里写报告并调用 `turn_resident_report_submit`，报告正文后留下工具行，导致 dsh-Go 把报告折进过程。改为先提交覆盖、再由下一条纯文本步骤输出报告后，报告是 turn 最后一条 assistant 消息且其后无工具行，因此保持在折叠过程之外。这只是插件侧协议修复：不修改 dsh-Go，也不拷贝其任何代码（dsh-Go 为 AGPL-3.0）；DSH Web 行为不变（仍依据 `plugin:turn-resident/final-report` 记录呈现）。
- **WebUI 任务容器与折叠**：外层容器在 turn 运行、等待或完成时都可用；可点击头部显示真实状态/总耗时，内部轮次多于 1 轮时显示轮次计数（`过程 · N 轮` / `过程已收起 · N 轮`，随界面语言本地化；0/1 轮省略）。内部轮次按触发来源分组，各有头部、有界滚动的过程体、状态与末条文本/页脚统计；原生步骤收纳框保持嵌套。取得合格报告的已完成轮次默认收起外层过程，只保留最终报告、人工消息以及停止/错误/降级提示；符合条件的普通已完成轮次也使用同一外层收纳。折叠节点保持挂载（`hidden="until-found"`），GenUI 交互状态在折叠/展开间完整保留；流式思维链、文本、工具、GenUI 卡片和表格仍走 DSH 原生/主题渲染管线。
- **兼容 `dsh-claude-style`**。常驻/普通轮次折叠内继续保留原生步骤分组，思维链和工具行通过 `dsh-claude-style` 的收纳框呈现而不是被平铺。重建后的 UI 保留官方 stylesheet 身份与主题 CSS 集成依赖的压缩 CSS 序列化，优先使用主题令牌，支持明暗、六套配色、窄屏、键盘导航、Reduced motion 与浏览器查找揭示。
- **Watcher 工具输出无损 JSON**。`watch_*` 工具结果使用 JSON 安全序列化：省略 `undefined`/函数，非有限数字与数组空洞转为 `null`，`-0` 转为 `0`，大整数输出为字符串而不是抛错。
- **Plugins 页面可见并可管理**。安装后侧栏 **Plugins** 的 **Installed plugins** 显示 **长任务常驻 (dsh-longer-turn)**（英文界面为 **Longer Turn (dsh-longer-turn)**），包含描述、图标与四个组件行（`turn-resident-agent-loop`、`turn-resident`、`turn-watcher`、`turn-resident-ui-chat`）。关闭 bundle 会将其从 `dsh.profile.bundles` 移除并恢复内置 `agent-loop` 与 `ui-chat` 行；重新开启即恢复 bundle 层。
- **诚实恢复**。parked 是进程内状态。宿主重启后恢复 watcher 与未处理事件，旧 turn 由带可见降级说明的新 turn 接替，不会伪装成同一 turn。

## 安装原理

DSH 0.3.0-rc.4 没有公开 API 能在不阻塞 `agent/turn-stopping` 的前提下停驻 turn，也没有可改变整轮折叠语义的扩展槽。因此本项目把三部分作为一个可管理的 bundle 一起交付：

1. **最小内核补丁** — `@deepseek-ai/dsh-agent-loop@0.3.0-rc.4`，在所有 `turn-stopping` 监听器结算之后增加显式 parked 阶段。
2. **Host 插件** — `turn-resident`（parked 生命周期、事件入口、输出台账、完成协议、控制工具）与 `turn-watcher`（watcher、sentinel 兼容）。
3. **重建的 `@deepseek-ai/dsh-client-ui-chat@0.3.0-rc.4`**，加入两级常驻折叠层。

`scripts/install.sh` 会把 bundle 包暂存到 `$DSH_HOME/longer-turn/plugin/dsh-longer-turn`，在包内建立私有 `node_modules` 软链以经运行中的 DSH 安装解析 `@deepseek-ai/*`，在 profile 的 `node_modules` 建 `dsh-longer-turn` 软链，把 `"dsh-longer-turn": "link:<staged>"` 写入 profile `dependencies` 并把 `dsh-longer-turn` 追加到 `dsh.profile.bundles`，profile `cordis.patch.yml` 只追加场景专属 extras。bundle patch 自身负责禁用内置 `agent-loop`/`ui-chat` 行并插入常驻行。全局 DSH 安装永远不会被修改。

> **注意**：修改正在运行的 DSH profile 会触发 DSH 热重载插件，可能中断进行中的 turn。请在当前没有长任务运行时安装、升级或回滚。开启 profile 热重载时 bundle 开关可以免重启生效；客户端模块变更可能仍需重启 `dsh web` 并刷新页面。

## 安装

前置：DSH 0.3.0-rc.4、Node.js ≥ 20、Python 3、`patch` 或 Python 回退。可选：`dsh-claude-style` 0.23.2/0.23.3/0.23.4 以获得主题化呈现。

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn

# 安装到真实 DSH profile（会先备份）。
bash scripts/install.sh \
  --dsh-home "$HOME/.dsh" --profile web \
  --allow-real-profile
```

DSH 安装路径以可移植方式发现：优先 `DSH_INSTALL_DIR` 或 `--dsh-install <dir>`，否则通过 `npm root -g` 找 `@deepseek-ai/dsh`，再否则使用 `PATH` 中的 `dsh` 可执行文件。安装版本必须恰好为 `0.3.0-rc.4`。

然后重启 `dsh web`（若 DSH 跑在宿主终端，请在宿主执行）并刷新浏览器。

安装器会写入：

- 暂存的 bundle 包与 watcher 状态：`~/.dsh/longer-turn/`
- 当前 `package.json` 与 `cordis.patch.yml` 的备份：`~/.dsh/profiles/web/backups-longer-turn/<时间戳>/`（唯一、只追加目录）
- profile `dependencies` 与 `dsh.profile.bundles` 中的 `dsh-longer-turn`、`profiles/web/node_modules/dsh-longer-turn` 软链，以及（需要时）`~/.dsh/profiles/web/cordis.patch.yml` 中一小段生成块（用于保留的 `ui-chat` 设置或隔离测试 extras）
- 安装状态：`~/.dsh/longer-turn/install-state.json`

### 先在隔离环境试用

```bash
bash scripts/install.sh \
  --dsh-home /tmp/dsh-longer-turn-home --profile web \
  --fresh-profile --shadow /tmp/dsh-longer-turn-shadow \
  --with-theme
```

`--shadow` 生成一个使用重建 `ui-chat` 的一次性 DSH 运行时；`--fresh-profile` 使用最小 profile。此模式不触碰真实 profile。不加 `--shadow` 时由 bundle patch 在隔离 profile 内直接挂载包内 UI（profile 模式）。

## 回滚 / 卸载

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` 只回滚**活动安装**：

- 若存在 `$DSH_HOME/longer-turn/install-state.json`，恢复备份的 profile `package.json` 与 `cordis.patch.yml`，删除安装器创建的 profile `node_modules` 软链（含 `dsh-longer-turn`），按标记移除包生成的 shadow 运行时，并删除 `$DSH_HOME/longer-turn`。
- 不要用 Plugins 页面的卸载按钮替代 `scripts/rollback.sh`：插件管理器卸载走包管理操作，不会恢复安装脚本的 profile 备份。

之后重启 `dsh web`（若只改了客户端资源则刷新即可）。

## 长轮次模式与设置

v0.0.7 起主代理/root 会话默认进入长轮次模式：Plugins 设置页的**全局长轮次开关**默认 ON，输入框底部**长轮次模式**会话开关默认 ON（按会话 opt-out）；无需手动 enable。会话开关 OFF 或全局 OFF 时回到 DSH 原生行为（模型停下即结束）。

- `turn_resident_finish`（`outcome: complete` 或 `gate`）是主代理长轮次的显式结束工具：调用后在下一 assistant 响应输出纯文本、无工具调用的最终总结即结束；未调用 finish 的停点由 Host 在同 turn 注入提醒（连续 3 次 fail-open）。初始重大闸门可先用官方 `ask_user_question` 并在回答后继续同一长轮次；执行中重大闸门用 `outcome: gate` 结束并在最终总结说明。
- `/long-turn <task>` 或 `/long-turn`（arm 下一条消息）可为单轮显式强制长轮次，即使会话开关 OFF 也只该轮生效；不改变持久开关、不跨会话；全局 OFF 时拒绝。
- 设置页两个开关：**全局长轮次开关**（`globalLongTurnEnabled`，默认 ON）为 master gate；**子代理决策协议开关**（`subagentDecisionProtocol`，默认 ON）控制子代理提示与 `turn_resident_lead_decision`。子代理/子会话不进入主代理 auto/forced/finish-only 规则，只接收子代理协议指引。
- 手动 resident 模式仍可用：`turn_resident_enable` / `turn_resident_disable` / `turn_resident_status`（或 profile 覆盖 `autoEnable: true`），使用两步式最终报告（`turn_resident_report_submit` 覆盖 + 纯文本报告）。**不要给 `cordis.patch.yml` 的 `turn-resident` 行添加 `config:` 覆盖默认值**，否则设置页保存会被 configEditor 拒绝；默认值由 Host Config schema 提供。
- 关闭会话开关会立即对该会话 fail-open（parked turn 唤醒并按原生方式关闭，后续常驻/watcher/sentinel 处理被拒绝或忽略，原生 DSH 继续正常工作）。设置保存在 session log（`plugin:turn-resident/setting`），缺省为开启，刷新、切换会话与宿主重启后保持正确。

代理可用的 watcher 工具：`watch_create`、`watch_list`、`watch_cancel`、`watch_status`。

`residentProcess` 默认值为 `extended`，符合条件的普通已完成轮次也会使用外层收纳（内部保留原生步骤分组）。若要让两级折叠只作用于显式常驻轮次，在 `turn-resident-ui-chat` 行配置中设为：

```yaml
residentProcess: resident
```

## Sentinel 与 watcher

内置 watcher 服务在 Host 侧运行，并通过同一事件入口唤醒常驻 turn。对于 sentinel：

- 活动的未打补丁 `dsh-sentinel`（0.16）通过 sidecar（`$DSH_HOME/sentinel.jsonl`）；兼容层把常驻触发送入当前 turn，并抑制重复的 idle followup。
- 使用打补丁的 sentinel（0.17）时，兼容层自动停用自身投递，避免双投。上游可选补丁位于 `payload/optional/`。
- watcher 事件在投递前先持久化稳定 ID，重试不会重复消费。

## 从源码构建 UI 与重新生成 manifest

重建后的 UI payload 已随仓库提交。如需针对本机 DSH 0.3.0-rc.4 安装从 `source/ui-chat` 重新构建：

```bash
npm install                 # 安装 esbuild 0.25.12；也可用 ESBUILD_MOD 指向已有 esbuild 模块
export DSH_INSTALL_DIR=/path/to/@deepseek-ai/dsh   # 若 npm root -g / dsh 能解析到则可省略
node scripts/build-ui.mjs
python3 scripts/sync-plugin-package.py .
python3 scripts/make-manifest.py .
```

`build-ui.mjs` 写入 `payload/ui/ui-chat/lib/client.js` 与 `lib/index.js`，过滤构建期文件注释以保证 bundle 不含本机绝对路径，并使用官方 stylesheet 键（`src/client/...`）与压缩 CSS。`sync-plugin-package.py` 把运行时子集复制到 `plugin-package/dsh-longer-turn/payload/`。`make-manifest.py` 为 `payload/` 与 `plugin-package/dsh-longer-turn/` 下全部文件记录 SHA-256，并生成可选的整仓库文件列表。

## 仓库结构

```
plugin-package/dsh-longer-turn/  DSH bundle 包（package.json、cordis.patch.yml、
                                 locale/row-locale、docs、icon、payload）
payload/
  host/turn-resident/            Host 核心插件
  host/turn-watcher/             watcher 与 sentinel 兼容
  kernel/                        agent-loop 0.3.0-rc.4 覆盖文件、补丁与 apply.sh
  ui/ui-chat/                    重建后的客户端 bundle
  ui/ui-chat-0.3.0-rc.4.patch    相对上游 ui-chat 源码的 unified diff
  optional/                      可选 sentinel 补丁
source/ui-chat/                 修改后的 ui-chat TypeScript/CSS 源码
scripts/
  install.sh  rollback.sh  profile-migrate.py  make-shadow.mjs
  build-ui.mjs  sync-plugin-package.py  make-manifest.py
manifest.json                   固定版本与文件哈希
README.md  README.en.md 首页（简体中文优先 / English）
CONTRIBUTING.md 发布说明与更新日志约定
LICENSES/  THIRD_PARTY_NOTICES.md
```

## 已知限制

- 锁定 **DSH 0.3.0-rc.4**；DSH 升级后需要重新生成内核补丁与 UI 覆盖并重新验证。
- parked 无法跨宿主进程重启保留；恢复会创建一个带可见说明的新 turn。
- `dsh-claude-style` 是可选的；未安装时控件回退到宿主令牌。
- sentinel 可选兼容补丁已在上游提出 [fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23)；合并前仍随 `payload/optional/` 提供。
- `turn-resident-ui-chat` 组件行在 Plugins 详情页会将其模块说明符显示为本机文件路径；这是客户端模块包身份解析所需，仅影响展示（行标题与本地化元数据正常显示）。
- dsh-Go 最终报告外露依赖两步式最终报告（先提交覆盖，再以下一个纯文本、无工具调用的 assistant 响应写报告）。把报告正文与 `turn_resident_report_submit` 放在同一响应的步骤会被拒绝并退回修订，不提供 dsh-Go 可用的同一步回退；旧布局的历史 turn 不改写，dsh-Go 仍可能折叠其报告文本，DSH Web 仍依据 final-report 记录正常显示。
- 启用 `dsh-claude-style` 0.23.3/0.23.4 时，在 **Plugins** 页面开/关 `dsh-longer-turn` bundle 会触发一条主题 `pageerror`（`sodium: …ChatView.module.css no longer carry the rules the table rewrites`）。这是主题 Sodium head observer 在 ui-chat 模块的 stylesheet 节点被断开/替换时的 stale-sheet 缺陷，并非重建 UI 引起：只用官方 ui-chat 替换同一 style 节点也能复现，且 bundle 开关本身仍正常生效。Chat 页面加载时 console 零错误、Sodium 规则改写正常；最小修复应在主题刷新守卫中（当被跟踪 stylesheet 因节点断开而消失时不要报缺规则）。
- v0.0.7 的完成/重大闸门判定由模型基于提示遵循（无结构化 gate 分类器）；未调用 finish 的提醒上限（3 次）与 final 后工具调用拒绝上限（3 次）后 fail-open，并记录原因。
- 全局与子代理协议开关是 Host volatile 配置（由 DSH settings/configForms 管理，保存立即生效）；全局 OFF 结束的在飞 turn 不会在重新 ON 后复活。
- **未真机项（由离线/core/fixtures 覆盖，不是产品失败）**：全局 OFF 时 `/long-turn` 拒绝；protocol OFF 时真实子会话提示；AgentTeams 成员工具 schema 不暴露 `turn_resident_lead_decision`（成员可用自身消息工具；协议提示写“when available”+批量 `[NEED_LEAD_DECISION]`，普通子会话工具/core 已 headless 验证）；初始 `ask_user_question` live（core fixtures）。不宣称这些已真机验证。
- `turn_resident_lead_decision` 沿 parentSession 链查找最近主代理；无父会话或父非 live 时返回 `delivered:false`。系统提示与协议指引为英文（与既有 Host prompt 一致）。
- UI 已知限制：轮次头部跑马灯为单次滚动；column 模式过程框在 shadow 下验证（真实 profile 为 `processRows=flat`）；A10 计数 roll 为整计数滚动；turn 起始约前 3 帧可能短暂有 2 条 context 行在 round events 外后收敛（稳态干净）。
- 写入真实 profile 与重启 `dsh web` 需要用户显式批准；脚本只有在传入 `--allow-real-profile` 时才会写入真实 `~/.dsh`，且重启始终由用户/宿主执行。

## 许可证与致谢

项目代码：[MIT](LICENSE)。上游声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。

WebUI 的任务容器版式、状态/耗时文案、折叠行为与 process-summary 约定以 DSH 官方 turn-process 视图和 `dsh-claude-style` 0.23.2/0.23.3/0.23.4（MIT License，Copyright (c) 2026 Nwflower）的交互/视觉语言为参考，并在安装该可选主题时使用其公开的 `--dsh-claude-*` CSS 自定义属性。本仓库未拷贝或再分发任何 `dsh-claude-style` 源码或样式表代码；其 Sodium 渲染引擎（PolyForm Shield）以及字体/美术资源未被使用或再分发。详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [`LICENSES/dsh-claude-style-MIT.txt`](LICENSES/dsh-claude-style-MIT.txt)。
