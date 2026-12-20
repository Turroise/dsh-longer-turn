# README_TEMPLATE — 通用插件首页模板 / Reusable plugin homepage template

本模板用于 DSH 插件及其同系列仓库。复制到仓库根 `README.md`（简体中文，主文档）与 `README.en.md`（English），两节数量、顺序、表格与命令块必须逐节对齐，中文优先。`plugin-package/<bundle>/README.md` 使用精简描述版，不内嵌 changelog。

**填写规则**
- 所有 `<...>` 占位符替换为实际内容；不要保留占位符或写未经验证的声明。
- README **不嵌入 changelog / 逐版本历史**；版本说明链接到 GitHub Releases（可选归档 `docs/releases/vX.Y.Z.md`）。
- 不写 evidence 路径、session UUID、本机路径、用户名/组名、主机名、token。
- 不夸大：不声明提升完成率/交付质量/节省费用，除非有可复核的实测证据；验证状态与未真机项如实分开。
- 本模板取代旧“仅 Highlights / Where / Baseline”说明（旧 Release 不改写）；Release Notes 使用 `RELEASE_TEMPLATE.md`。
- 同系列插件可复用本模板；模板本身不进入运行时 npm 包。

---

## 中文骨架 / Simplified Chinese skeleton

```markdown
[简体中文](README.md) | [English](README.en.md)

# <插件名>（<中文短名>）

<一句话定位：为 DeepSeek Harness（DSH <基线版本>）提供……；说清改变的行为与产物。>

> **当前发布版本：v<X.Y.Z>**（<日期>）。各版本说明只在 [GitHub Releases](<releases-url>) 维护；本仓库不嵌入 changelog。

## 速览

| 项目 | 值 |
| --- | --- |
| DSH 基线 | **<0.3.0-rc.x>**；替换/补丁的官方包及精确版本：<list> |
| 侵入级别 | <替换哪些官方包/内核补丁/客户端 UI；写入 profile 的哪些内容；是否修改全局 DSH 安装；可逆性说明> |
| 隔离试用 | `<一行可复制命令：--shadow / --fresh-profile 或等效>`（不触碰真实 profile） |
| 可逆性 | 安装前备份到 `<备份位置>`；回滚 `<scripts/rollback.sh ...>`；仅回滚活动安装；<需用户执行的重启/刷新说明> |

## Before / After

| 维度 | Before（原生 DSH） | After（本插件） |
| --- | --- | --- |
| turn 组织 | <外部消息到达后 turn 如何结束/碎片化> | <如何收纳为同一长轮次的内部轮次> |
| 过程呈现 | <原生过程如何展示> | <两级折叠/内部轮次/最终报告如何呈现> |
| 完成边界 | <模型停点如何结束> | <显式结束工具/最终总结/兜底语义> |
| 回看与复核 | <跨多个 turn 拼凑> | <一个容器内按轮次回看、可展开> |
| 关闭/卸载后 | <原生行为> | <回退到原生行为，不残留加工> |

## 核心能力与边界

**能力**
- **<能力 1>**：<结果导向的一句话>。
- **<能力 2>**：<结果导向的一句话>。
- **<能力 3>**：<结果导向的一句话>。
- **<能力 4>**：<结果导向的一句话>。

**边界与范围声明**
- 聚焦于：<降低阅读/复核成本、改善工作流等真实目标>；**不声明** <未经验证的提升，如完成率/质量/省钱>。
- 适用范围：<主会话 / 子会话 / 普通 turn / 强制 turn / OFF>；提供 <开关> 供用户选择，关闭恢复 DSH 原生行为。
- 不改变：<原生事件来源与语义、会话日志、不杀 holds、不修改全局 DSH 安装等>。
- 未真机项：见下方“已知限制与未真机项”，不要把离线验证说成真机已验证。

## 快速开始

前置：<DSH 精确版本、Node.js ≥ <版本>、Python 3、其他可选依赖>。

### 1. 先在隔离环境试用

```bash
<可复制的隔离安装/试用命令（--shadow / --fresh-profile）>
```

预期：<会看到什么；如何确认不触碰真实 profile；测试入口（可选）>。

### 2. 真实安装

> [!IMPORTANT]
> 安装会写入真实 profile 并可能触发热重载。请先备份、确认当前没有活跃的长任务/turn，并仅在明确批准后传入 `--allow-real-profile`。重启 `dsh web` 由用户/宿主执行；按需刷新浏览器。安装器会写入：<路径列表>。

```bash
<可复制的真实安装命令>
```

预期与后续：<如何确认生效；需要重启还是热重载；如何查看 Plugins 列表>。

### 3. 日常使用与默认值

<3–5 步日常操作，例如：正常派发任务；需要强制单轮时用 `/long-turn`；如何查看/关闭开关>。

| 组件 / 入口 | 默认 | 作用域 | 关闭 / 例外效果 |
| --- | --- | --- | --- |
| <全局长轮次开关> | <ON> | <所有主会话> | <master gate；已 parked 会话如何 fail-open；`/long-turn` 是否拒绝> |
| <会话级开关> | <ON> | <单个会话> | <立即回退原生；持久化位置> |
| <子代理决策协议> | <ON/OFF> | <仅子代理/子会话> | <不注入提示；lead-decision 行为> |
| `/long-turn` | <命令> | <单轮强制> | <不改持久开关/不跨会话/全局 OFF 时拒绝> |
| <手动模式或结束工具> | <...> | <...> | <...> |

## 回滚 / 卸载

> [!WARNING]
> 回滚前先停止活跃长任务；不要用 Plugins 页面的卸载按钮替代 `scripts/rollback.sh`（包管理器卸载不会恢复安装脚本的 backup）。回滚只针对当前活动安装；<哪些内容不会自动清理 / 是否需要重启>。

```bash
<可复制的回滚命令（含 --allow-real-profile 等授权 flag）>
```

验证：<回滚后如何确认 profile 恢复、软链/目录已移除；是否刷新/重启>。

## <details><summary>工作原理与兼容矩阵</summary>

### 架构

<Host / 内核 / watcher / 重建 UI / bundle 各自职责；安装器写入哪些内容；热重载/重启要求；关键状态与持久化位置。>

### 兼容矩阵

| 项目 | 支持 / 验证状态 |
| --- | --- |
| DSH | **<精确基线>**（<被替换/补丁的官方包与版本>）；<其他版本未验证> |
| 可选主题 | <名称 + 版本范围 + 验证状态>；未安装时回退 <宿主令牌> |
| 可选集成 | <genui 等版本> |
| 运行时 | Node.js ≥ <版本>；Python 3；<其他> |
| 安装模式 | `--shadow` 隔离运行时；`--fresh-profile` 隔离 profile；真实 profile 需 `--allow-real-profile` |
| 不支持 / 未验证 | <组合列表> |

### 构建与发布（可选）

<UI 构建、sync、manifest、版本 bump 命令；指向 `docs/DETAIL*.md` 与 `docs/templates/RELEASE_TEMPLATE.md`。>

</details>

## 已知限制与未真机项

### 已知限制

- <限制 1：影响 + 规避/说明，≤2 句>。
- <限制 2：……>。

### 未真机项（仅离线 / shadow / core 覆盖，不是产品失败）

- <项目>：<已覆盖方式>；<未真机原因>。
- <项目>：<已覆盖方式>；<未真机原因>。

### 权限与安全边界

- 真实 profile 写入与 `dsh web` 重启需用户显式批准；脚本默认使用隔离目标。
- 公共树不包含本机路径/凭据/session UUID；发布前做敏感内容扫描（当前树 + 历史只读）；旧历史不改写，除非用户明确授权。

## 许可证与致谢

<许可证 + 第三方声明链接 + 参考项目及许可；不拷贝/不再分发说明。>
```

---

## English skeleton（与中文逐节对齐）

```markdown
[简体中文](README.md) | [English](README.en.md)

# <Plugin name>

<One-line positioning: what it provides for DeepSeek Harness (DSH <baseline>), the behavior and artifacts it changes.>

> **Current release: v<X.Y.Z>** (<date>). Release notes live only in [GitHub Releases](<releases-url>); this repository does not embed a changelog.

## At a Glance

| Item | Value |
| --- | --- |
| DSH baseline | **<0.3.0-rc.x>**; replaced/patched official packages and exact versions: <list> |
| Intrusion level | <official packages / kernel patch / client UI replaced; what is written to the profile; whether the global DSH install is modified; reversibility> |
| Isolated trial | `<copyable command: --shadow / --fresh-profile or equivalent>` (does not touch the real profile) |
| Reversibility | Backup at `<backup location>`; rollback `<scripts/rollback.sh ...>`; only the active install; <restart/refresh note> |

## Before / After

| Dimension | Before (native DSH) | After (this plugin) |
| --- | --- | --- |
| Turn organization | <how external messages end/split turns> | <how they are nested into one long turn's internal rounds> |
| Process presentation | <native process display> | <two-level folding / rounds / final report> |
| Completion boundary | <how a model stop ends the turn> | <explicit finish tool / final summary / fallback semantics> |
| Review cost | <stitching multiple turns> | <one container, rounds expandable> |
| OFF / uninstall | <native behavior> | <back to native, no residue> |

## Capabilities & Boundaries

**Capabilities**
- **<Capability 1>**: <one outcome-focused sentence>.
- **<Capability 2>**: <one outcome-focused sentence>.
- **<Capability 3>**: <one outcome-focused sentence>.
- **<Capability 4>**: <one outcome-focused sentence>.

**Boundaries and scope**
- Focused on: <reducing reading/review cost, workflow improvement>; **does not claim** <unverified improvements such as completion rate, quality, or cost savings>.
- Applies to: <main sessions / child sessions / ordinary turns / forced turns / OFF>; provides <switches> for the user; OFF restores native DSH behavior.
- Does not change: <event sources and semantics, session logs, no killing holds, no modification of the global DSH install>.
- Unverified items: see "Known Limits & Unverified" below; do not present offline checks as real-machine verification.

## Quick Start

Requirements: <exact DSH version, Node.js ≥ <version>, Python 3, optional dependencies>.

### 1. Try it in isolation first

```bash
<copyable isolated install/trial command (--shadow / --fresh-profile)>
```

Expected: <what appears; how to confirm the real profile is untouched; optional test entry>.

### 2. Real installation

> [!IMPORTANT]
> Installation writes to the real profile and may trigger hot reload. Back up first, confirm no long turn is active, and pass `--allow-real-profile` only with explicit approval. Restarting `dsh web` is done by the user/host; refresh the browser as needed. The installer writes: <paths>.

```bash
<copyable real install command>
```

Expected: <how to confirm it is active; restart vs hot reload; where it appears in Plugins>.

### 3. Daily use and defaults

<3–5 daily-use steps, e.g. dispatch normally, use `/long-turn` for a forced single turn, inspect/toggle switches>.

| Component / entry | Default | Scope | OFF / exception behavior |
| --- | --- | --- | --- |
| <Global long-turn switch> | <ON> | <all main sessions> | <master gate; parked fail-open; /long-turn rejected> |
| <Per-session switch> | <ON> | <one session> | <immediate native fallback; persistence> |
| <Subagent decision protocol> | <ON/OFF> | <child sessions only> | <no prompt; lead-decision behavior> |
| `/long-turn` | <command> | <single-turn force> | <no durable switch change; no cross-session; rejected when global OFF> |
| <Manual mode or finish tool> | <...> | <...> | <...> |

## Rollback / Uninstall

> [!WARNING]
> Stop active long turns first; do not use the Plugins uninstall button instead of `scripts/rollback.sh` (package-manager uninstall does not restore the installer backup). Rollback covers the active install only; <what is not removed automatically / restart requirement>.

```bash
<copyable rollback command (with --allow-real-profile or equivalent)>
```

Verify: <how to confirm the profile is restored, links/dirs removed; refresh/restart>.

## <details><summary>How it works & compatibility matrix</summary>

### Architecture

<Responsibilities of Host / kernel / watcher / rebuilt UI / bundle; what the installer writes; hot reload vs restart; state and persistence paths.>

### Compatibility matrix

| Item | Support / verification status |
| --- | --- |
| DSH | **<exact baseline>** (<replaced/patched official packages>); <other versions unverified> |
| Optional theme | <name + versions + verification status>; falls back to <host tokens> without it |
| Optional integrations | <genui etc.> |
| Runtime | Node.js ≥ <version>; Python 3; <others> |
| Install modes | `--shadow` isolated runtime; `--fresh-profile` isolated profile; real profile requires `--allow-real-profile` |
| Unsupported / unverified | <combinations> |

### Build & release (optional)

<UI build, sync, manifest, version bump; link `docs/DETAIL*.md` and `docs/templates/RELEASE_TEMPLATE.md`.>

</details>

## Known Limits & Unverified

### Known limits

- <Limit 1: impact + workaround/explanation, ≤2 sentences>.
- <Limit 2>.

### Unverified items (offline / shadow / core coverage only; not product failures)

- <Item>: <coverage>; <why not verified on a real machine>.
- <Item>: <coverage>; <why not verified on a real machine>.

### Permissions & security boundaries

- Real profile writes and `dsh web` restarts require explicit user approval; scripts default to isolated targets.
- The public tree contains no local paths, credentials, or session UUIDs; run a sensitive-content scan (current tree + read-only history) before release; do not rewrite history without explicit user approval.

## License & acknowledgments

<License + third-party notices link + reference projects and licenses; no source/style copying or redistribution.>
```

---

## 发布前 README 自查 / Pre-release README checklist

- [ ] `README.md` 为简体中文主文档，`README.en.md` 为英文；顶部互链中文优先。
- [ ] 两份 README 的 h2 数量、顺序、表格行数/结构一致（逐节对齐）。
- [ ] 顶部速览表 4 行齐备：DSH 基线 / 侵入级别 / 隔离试用 / 可逆性。
- [ ] 有 Before/After 对比表、核心能力与明确范围声明（不夸大）。
- [ ] 快速开始顺序为：隔离试用 → 真实安装（含 `[!IMPORTANT]`）→ 日常使用与默认表。
- [ ] 回滚/卸载含 `[!WARNING]` + 可复制命令；注明不要用 Plugins 卸载替代。
- [ ] 工作原理与兼容矩阵在 `<details>` 中；已知限制与未真机项分开，不把离线验证写成真机验证。
- [ ] README 不包含 changelog / 逐版本历史 / evidence 路径 / session UUID / 本机路径。
- [ ] 体积：中文建议 ≤ 12 KB、英文 ≤ 14 KB；细节留在 `docs/DETAIL*.md` 与 Releases。
- [ ] 无旧项目名（除非在明确的历史说明中，且当前树应尽量为 0）。
