[中文](README.zh-CN.md) | [English](README.md)

# DSH Longer Turn（长任务常驻）

**v1.0.0** — 面向 DeepSeek Harness（DSH）的事件驱动常驻单轮与可折叠过程呈现。

这个项目让长任务始终停留在**同一个 DSH turn** 中，同时持续接收子代理、后台 job、人工、自建 watcher 和 sentinel 事件。等待由宿主事件驱动：不轮询、不注入模型心跳、不冻结会话、也不靠一个悬置的 tool call 维持 turn。WebUI 把中间思维链、文本、工具产出、GenUI 交互卡片和文本化表格收进两级可折叠过程区：每个响应输出完毕后收起，整轮取得合格最终报告后外层收起，只留下最终报告。

项目原名 **dsh-turn-resident**（v0.0.2）。旧 v0.0.2 安装可通过 `scripts/install.sh --upgrade` 就地迁移；见[从 dsh-turn-resident / 旧版本升级](#从-dsh-turn-resident--旧版本升级)。

固定基线：**DSH 0.3.0-rc.2**，其中 `@deepseek-ai/dsh-agent-loop` 与 `@deepseek-ai/dsh-client-ui-chat` 均锁定 **0.3.0-rc.2**。可选视觉适配：**dsh-claude-style 0.23.2**。可选测试集成：**@changfenhuang/dsh-genui 0.18.2**。

## 仓库名与已安装 bundle 包的关系

- 仓库（以及根 `package.json`，标记为 `private`）名为 **dsh-longer-turn**，是发布仓库，包含安装脚本、payload、源码、构建脚本与 manifest。
- `plugin-package/dsh-longer-turn/` 是真正的、自包含的 **DSH bundle 包**，名称同样是 **dsh-longer-turn**（`dsh.bundle.patch -> ./cordis.patch.yml`）。`scripts/install.sh` 把它复制进 DSH home、软链到 profile 的 `node_modules`，并写入 profile 的 `dependencies` 与 `dsh.profile.bundles`。两处同名是有意为之：仓库分发的是同名包，而 DSH 实际加载并显示在 Plugins 页面的是内嵌的 bundle 包。

## 特性

- **跨小时、跨天保持同一 turn**。等待期间 turn 保持打开；输入与事件在宿主内唤醒同一 turn。只有显式完成、用户取消/关闭、插件卸载或致命错误才会收尾。
- **事件驱动，空闲零模型调用**。parked 等待不使用定时器，不调用模型；30 小时虚拟时钟测试验证等待期间模型请求数为 0。
- **所有事件来源**。人工排队/插话、子代理消息与结算、后台 job、Host watcher（文件/目录、进程、端口、命令、HTTP、时间/超时、webhook）和 sentinel。事件来源原样保留，重试幂等。
- **显式完成协议**。`turn_resident_finish` 进入最终报告阶段；模型写出覆盖输出台账中每个产出步骤的正常可见报告，然后调用 `turn_resident_report_submit`。合格的最终报告是 turn 最后一条 assistant 消息，后面不会再有 assistant 步骤或遗留输入；缺项会在同一 turn 内退回修订。
- **WebUI 两级折叠**。常驻轮次在运行/等待期间保留外层过程控件；响应按内部轮次组织（状态头部、可折叠内容、末条文本页脚），条目在输出结束后折叠、可手动展开。外层控件在内部轮次多于 1 轮时显示轮次计数（`过程 · N 轮` / `过程已收起 · N 轮`，随界面语言本地化；0 或 1 轮时省略）。turn 取得合格报告并以 `completed` 结束后，外层过程收起，最终报告、人工消息以及停止/错误/降级提示继续可见。符合条件的普通已完成轮次默认也使用同一外层收纳。折叠节点保持挂载（`hidden="until-found"`），GenUI 交互状态在折叠/展开间完整保留；流式思维链、文本、工具、GenUI 卡片和表格仍走 DSH 原生/主题渲染管线。
- **兼容 `dsh-claude-style`**。常驻/普通轮次折叠内继续保留原生步骤分组，思维链和工具行通过 `dsh-claude-style` 的收纳框呈现而不是被平铺。重建后的 UI 保留官方 stylesheet 身份与主题 CSS 集成依赖的压缩 CSS 序列化，优先使用主题令牌，支持明暗、六套配色、窄屏、键盘导航、Reduced motion 与浏览器查找揭示。
- **Watcher 工具输出无损 JSON**。`watch_*` 工具结果使用 JSON 安全序列化：省略 `undefined`/函数，非有限数字与数组空洞转为 `null`，`-0` 转为 `0`，大整数输出为字符串而不是抛错。
- **Plugins 页面可见并可管理**。安装后侧栏 **Plugins** 的 **Installed plugins** 显示 **长任务常驻 (dsh-longer-turn)**（英文界面为 **Longer Turn (dsh-longer-turn)**），包含描述、图标与四个组件行（`turn-resident-agent-loop`、`turn-resident`、`turn-watcher`、`turn-resident-ui-chat`）。关闭 bundle 会将其从 `dsh.profile.bundles` 移除并恢复内置 `agent-loop` 与 `ui-chat` 行；重新开启即恢复 bundle 层。
- **诚实恢复**。parked 是进程内状态。宿主重启后恢复 watcher 与未处理事件，旧 turn 由带可见降级说明的新 turn 接替，不会伪装成同一 turn。

## 安装原理

DSH 0.3.0-rc.2 没有公开 API 能在不阻塞 `agent/turn-stopping` 的前提下停驻 turn，也没有可改变整轮折叠语义的扩展槽。因此本项目把三部分作为一个可管理的 bundle 一起交付：

1. **最小内核补丁** — `@deepseek-ai/dsh-agent-loop@0.3.0-rc.2`，在所有 `turn-stopping` 监听器结算之后增加显式 parked 阶段。
2. **Host 插件** — `turn-resident`（parked 生命周期、事件入口、输出台账、完成协议、控制工具）与 `turn-watcher`（watcher、sentinel 兼容）。
3. **重建的 `@deepseek-ai/dsh-client-ui-chat@0.3.0-rc.2`**，加入两级常驻折叠层。

`scripts/install.sh` 会把 bundle 包暂存到 `$DSH_HOME/longer-turn/plugin/dsh-longer-turn`，在包内建立私有 `node_modules` 软链以经运行中的 DSH 安装解析 `@deepseek-ai/*`，在 profile 的 `node_modules` 建 `dsh-longer-turn` 软链，把 `"dsh-longer-turn": "link:<staged>"` 写入 profile `dependencies` 并把 `dsh-longer-turn` 追加到 `dsh.profile.bundles`，profile `cordis.patch.yml` 只追加场景专属 extras。bundle patch 自身负责禁用内置 `agent-loop`/`ui-chat` 行并插入常驻行。全局 DSH 安装永远不会被修改。

> **注意**：修改正在运行的 DSH profile 会触发 DSH 热重载插件，可能中断进行中的 turn。请在当前没有长任务运行时安装、升级或回滚。开启 profile 热重载时 bundle 开关可以免重启生效；客户端模块变更可能仍需重启 `dsh web` 并刷新页面。

## 安装

前置：DSH 0.3.0-rc.2、Node.js ≥ 20、Python 3、`patch` 或 Python 回退。可选：`dsh-claude-style` 0.23.2 以获得主题化呈现。

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn

# 安装到真实 DSH profile（会先备份）。
bash scripts/install.sh \
  --dsh-home "$HOME/.dsh" --profile web \
  --allow-real-profile
```

DSH 安装路径以可移植方式发现：优先 `DSH_INSTALL_DIR` 或 `--dsh-install <dir>`，否则通过 `npm root -g` 找 `@deepseek-ai/dsh`，再否则使用 `PATH` 中的 `dsh` 可执行文件。安装版本必须恰好为 `0.3.0-rc.2`。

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

### 从 dsh-turn-resident / 旧版本升级

`install.sh --upgrade` 执行的是**就地迁移**，不会整份恢复旧安装备份：

```bash
# 可选：只读预览 patch 迁移结果：
python3 scripts/profile-migrate.py \
  --patch ~/.dsh/profiles/web/cordis.patch.yml \
  --state ~/.dsh/turn-resident/install-state.json --diff

# 迁移旧 dsh-turn-resident v0.0.2 安装：
bash scripts/install.sh \
  --dsh-home "$HOME/.dsh" --profile web \
  --allow-real-profile --upgrade
```

`--upgrade` 做以下事情：

1. 先把**当前** profile 的 `package.json` 与 `cordis.patch.yml` 备份到新的时间戳备份目录。
2. 用 `scripts/profile-migrate.py` 只删除安装器生成的 patch 块（旧 `# ---- turn-resident package block ...` 标记及其生成的条目：`agent-loop`/`ui-chat` disable 与 `turn-resident-*` 的 insert）。其他所有 profile 改动——安装后改过的依赖与 bundle 选择、其他插件配置（例如修改过的 `agent-default-model` provider/model）——原样保留。
3. 原样保留当前 profile `dependencies` 与 `dsh.profile.bundles`，只追加/更新 `dsh-longer-turn` 条目。
4. 把旧 `watcher-state` 复制到 `$DSH_HOME/longer-turn/watcher-state`，并保留旧 `$DSH_HOME/turn-resident` root，使回滚能恢复到可用的上一版安装。
5. 若迁移后仍检测到旧内容，会以退出码 9 中止且不修改 profile patch。存在任一安装状态时，不带 `--upgrade` 的安装会被拒绝（退出码 5）。

对已安装 `dsh-longer-turn` 的升级同样就地剥除其自身生成的块，并沿用最初的回滚基线（升级前快照记录在 `upgradeSnapshotDir`）。

## 回滚 / 卸载

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` 只回滚**活动安装**：

- 若存在 `$DSH_HOME/longer-turn/install-state.json`，恢复备份的 profile `package.json` 与 `cordis.patch.yml`，删除安装器创建的 profile `node_modules` 软链（含 `dsh-longer-turn`），按标记移除包生成的 shadow 运行时，并删除 `$DSH_HOME/longer-turn`。
- 否则若存在旧 `$DSH_HOME/turn-resident/install-state.json`，则回滚旧安装布局。
- 旧布局 `--upgrade` 之后，**第一次**回滚恢复升级前的 profile 并删除 `$DSH_HOME/longer-turn`，保留下来的旧 `$DSH_HOME/turn-resident` 仍可使用；确实要连旧布局一起回滚时再执行第二次回滚。
- 不要用 Plugins 页面的卸载按钮替代 `scripts/rollback.sh`：插件管理器卸载走包管理操作，不会恢复安装脚本的 profile 备份。

之后重启 `dsh web`（若只改了客户端资源则刷新即可）。

## 开启常驻模式

常驻模式**按会话默认关闭**。

- 在会话中让代理调用 `turn_resident_enable`（工具：`turn_resident_enable`、`turn_resident_disable`、`turn_resident_status`）。任务真正完成时调用 `turn_resident_finish`，随后模型生成可见最终报告并调用 `turn_resident_report_submit`。
- 或在 profile patch 中覆盖 `turn-resident` 行并设置 `autoEnable: true`，让新会话自动进入常驻。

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

重建后的 UI payload 已随仓库提交。如需针对本机 DSH 0.3.0-rc.2 安装从 `source/ui-chat` 重新构建：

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
  kernel/                        agent-loop 0.3.0-rc.2 覆盖文件、补丁与 apply.sh
  ui/ui-chat/                    重建后的客户端 bundle
  ui/ui-chat-0.3.0-rc.2.patch    相对上游 ui-chat 源码的 unified diff
  optional/                      可选 sentinel 补丁
source/ui-chat/                 修改后的 ui-chat TypeScript/CSS 源码
scripts/
  install.sh  rollback.sh  profile-migrate.py  make-shadow.mjs
  build-ui.mjs  sync-plugin-package.py  make-manifest.py
manifest.json                   固定版本与文件哈希
LICENSES/  THIRD_PARTY_NOTICES.md
```

## 已知限制

- 锁定 **DSH 0.3.0-rc.2**；DSH 升级后需要重新生成内核补丁与 UI 覆盖并重新验证。
- parked 无法跨宿主进程重启保留；恢复会创建一个带可见说明的新 turn。
- `dsh-claude-style` 是可选的；未安装时控件回退到宿主令牌。
- sentinel 可选兼容补丁已在上游提出 [fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23)；合并前仍随 `payload/optional/` 提供。
- `turn-resident-ui-chat` 组件行在 Plugins 详情页会将其模块说明符显示为本机文件路径；这是客户端模块包身份解析所需，仅影响展示（行标题与本地化元数据正常显示）。
- 启用 `dsh-claude-style` 0.23.2 时，在 **Plugins** 页面开/关 `dsh-longer-turn` bundle 会触发一条主题 `pageerror`（`sodium: …ChatView.module.css no longer carry the rules the table rewrites`）。这是主题 Sodium head observer 在 ui-chat 模块的 stylesheet 节点被断开/替换时的 stale-sheet 缺陷，并非重建 UI 引起：只用官方 ui-chat 替换同一 style 节点也能复现，且 bundle 开关本身仍正常生效。Chat 页面加载时 console 零错误、Sodium 规则改写正常；最小修复应在主题刷新守卫中（当被跟踪 stylesheet 因节点断开而消失时不要报缺规则）。
- 写入真实 profile 与重启 `dsh web` 需要用户显式批准；脚本只有在传入 `--allow-real-profile` 时才会写入真实 `~/.dsh`，且重启始终由用户/宿主执行。

## 验证

本版本已在隔离 DSH home 中用脚本模型与无头 Chromium 验证：30 小时虚拟时钟下单 turn 常驻且等待期零模型调用，人工/子代理/job/watcher/sentinel 事件能力，真实 `dsh-genui` 与真实 `dsh-claude-style` 集成，重建 UI 套件（含运行/等待折叠、内部轮次、原生步骤分组、CSS 兼容），watcher 工具无损 JSON，Plugins 页面显示与 bundle 开关，保留当前 profile 改动的旧布局迁移，以及安装/升级/回滚冒烟。上述测试未修改真实 profile。

## 许可证

项目代码：[MIT](LICENSE)。上游声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `LICENSES/`。
