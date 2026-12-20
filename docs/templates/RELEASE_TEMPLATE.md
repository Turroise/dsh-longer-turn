# RELEASE_TEMPLATE — 通用插件 Release Notes 模板 / Bilingual release notes template

本模板用于 DSH 插件及其同系列仓库的 GitHub Release 正文与仓库归档稿 `docs/releases/v<X.Y.Z>.md`。**简体中文在前，English 在后**；每种语言严格按以下顺序，不得省略必填项（无内容写“无 / None”并说明原因）。旧的“仅 Highlights / Where / Baseline 三节”规则已被本模板取代（仅 v0.0.7 及更早适用）；**旧 Release 不改写**。

**硬规则**
- 双语：简体中文块在前、English 块在后；两块章节顺序与事实一致。
- 必须包含：TL;DR、At a Glance 表（4 行）、`[!CAUTION]` Breaking Changes 与迁移（无 Breaking 也须明确写“无”并说明兼容性）、Added、Changed & Simplified、Fixed、Verification & Known Limits、可复制升级/回滚命令、Full Changelog 链接。
- **Verification 必须严格分区**：Offline / shadow / automated（单元/无头/fixture）与 Real-machine / live（真实 DSH 会话）分开写；未真机项单列并说明已由何种离线方式覆盖；**禁止把离线验证写成真机已验证**，禁止夸大。
- 不写 evidence 路径、session UUID、本机路径、用户名/组名、主机名、token；可写测试命令、计数、日期与 DSH/theme 版本。
- 升级/回滚命令必须可复制，写明所需授权 flag（如 `--allow-real-profile`）、是否需要重建 UI / 重跑安装 / 重启 `dsh web` / 仅热重载。
- 占位符 `<...>` 必须全部替换为真实值；尚未验证的值写 `NOT_RUN` / 待验证，不得编造。
- 发布前按模板末尾 checklist 自查；本模板本身不进入运行时 npm 包。

---

## 中文 Release Notes 骨架（放前面）

```markdown
# v<X.Y.Z> — <YYYY-MM-DD>

## TL;DR

- <最重要变化 1：一句话，结果导向>。
- <最重要变化 2：……>。
- <升级风险 / 是否需要重跑安装或重建 UI / 是否 Breaking>。
- <真实机器验证状态（一句话，不夸大）>。

## At a Glance

| 项目 | 值 |
| --- | --- |
| DSH 基线 | **<0.3.0-rc.x>**；替换/补丁的官方包：<list> |
| Breaking Changes | <有/无>；<一句最重影响；无则说明兼容性> |
| 是否需要重建 UI / 重跑安装 | UI：<是/否 + 如何重建>；安装：<是否必须重跑 scripts/install.sh>；重启：<是否需要 dsh web 重启 / 仅热重载> |
| Manifest SHA-256 | `<sha256>`（或 `N/A` 并说明原因，例如仅文档变更） |

## Breaking Changes 与迁移

> [!CAUTION]
> <一句话说明 Breaking 的影响与必须采取的动作；无 Breaking 时保留本块并写“无 Breaking Changes，本版本向后兼容……”，同时说明兼容范围。>

- **<Breaking 1>**：<旧行为 → 新行为；影响面；迁移步骤（可复制命令/配置改动）；回滚方式>。
- **<Breaking 2>**：<……>。

**迁移步骤**

```bash
# 1. 备份 / 确认无活跃长任务
<copyable command>
# 2. 重新安装 / 重建 UI（按实际需要）
<copyable command>
# 3. 重启或热重载说明
<copyable command / note>
```

## Added

- **<新增功能/工具/开关/文档>**：<具体、可验证的描述；默认值与作用域>。
- <……>。

## Changed & Simplified

- **<行为变化 / 默认值变化>**：<old → new、作用域、影响>。
- **<简化/移除>**：<移除了什么旧机制/旧代码/字段；迁移方式；不再保留的原因>。
- <……>。

## Fixed

- **<现象 → 根因 → 修复>**：<缺陷现象；根因；修复方式；回归覆盖>。
- <……>。

## Verification & Known Limits

### Offline / shadow / automated

| 项目 | 命令 / 套件 | 结果 | 环境 / 日期 |
| --- | --- | --- | --- |
| <Host 套件> | `<command>` | <N/N PASS；失败项> | <DSH/额外版本；日期> |
| <UI 套件> | `<command>` | <N/N PASS> | <...> |
| <其他套件（watcher / manifest / smoke / npm pack）> | `<command>` | <N/N PASS> | <...> |

> 以上为单元/无头/fixture/shadow 验证，不等同于真实机器验收。

### Real-machine / live

| 项目 | 环境 | 结果 | 说明 |
| --- | --- | --- | --- |
| <真实验收套件> | <DSH 版本、是否复用会话、是否新建会话> | <N/N PASS 或 NOT_RUN> | <覆盖项；未覆盖项> |

### Known Limits

- <已知限制：影响 + 规避/说明>。

### 未真机项（仅离线 / shadow / core 覆盖，不是产品失败）

- <项目>：<覆盖方式>；<未真机原因>；不宣称已真机验证。
- <……>。

## 升级 / 回滚命令

```bash
# 升级（复制后按需修改路径/flags）
<backup / active-turn check / install command / build UI / restart note>
```

```bash
# 回滚（仅回滚活动安装；不会恢复非安装器修改；重启/刷新说明）
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

## Full Changelog

**Full Changelog**: <https://github.com/<owner>/<repo>/compare/v<prev>...v<this>>
归档：`docs/releases/v<X.Y.Z>.md`
```

---

## English Release Notes skeleton（放后面，逐节对齐）

```markdown
# v<X.Y.Z> — <YYYY-MM-DD>

## TL;DR

- <Most important change 1: one result-focused sentence>.
- <Most important change 2>.
- <Upgrade risk / whether reinstall or UI rebuild is required / any breaking change>.
- <Real-machine verification status in one honest sentence>.

## At a Glance

| Item | Value |
| --- | --- |
| DSH baseline | **<0.3.0-rc.x>**; replaced/patched official packages: <list> |
| Breaking Changes | <Yes/No>; <worst single impact; if none, state compatibility> |
| Rebuild UI / rerun installer required | UI: <yes/no + how>; Install: <must rerun scripts/install.sh? >; Restart: <dsh web restart vs hot reload only> |
| Manifest SHA-256 | `<sha256>` (or `N/A` with reason, e.g. docs-only change) |

## Breaking Changes & Migration

> [!CAUTION]
> <One sentence on impact and required action; if none, keep this block and state "No breaking changes; backward compatible..." with compatibility scope.>

- **<Breaking 1>**: <old behavior → new behavior; scope; migration steps (copyable command/config); rollback>.
- **<Breaking 2>**: <...>.

**Migration steps**

```bash
# 1. Backup / confirm no active long turn
<copyable command>
# 2. Reinstall / rebuild UI if required
<copyable command>
# 3. Restart or hot reload note
<copyable command / note>
```

## Added

- **<New capability/tool/switch/doc>**: <specific, verifiable description; default and scope>.
- <...>.

## Changed & Simplified

- **<Behavior/default change>**: <old → new, scope, impact>.
- **<Simplified/removed>**: <what old mechanism/field was removed; migration; why>.
- <...>.

## Fixed

- **<Symptom → root cause → fix>**: <symptom; root cause; fix; regression coverage>.
- <...>.

## Verification & Known Limits

### Offline / shadow / automated

| Item | Command / suite | Result | Environment / date |
| --- | --- | --- | --- |
| <Host suite> | `<command>` | <N/N PASS; failures> | <DSH/extra versions; date> |
| <UI suite> | `<command>` | <N/N PASS> | <...> |
| <Other suites (watcher / manifest / smoke / npm pack)> | `<command>` | <N/N PASS> | <...> |

> These are unit/headless/fixture/shadow checks; they are not real-machine acceptance.

### Real-machine / live

| Item | Environment | Result | Notes |
| --- | --- | --- | --- |
| <Live acceptance suite> | <DSH version, same session reused, new session created?> | <N/N PASS or NOT_RUN> | <covered; not covered> |

### Known Limits

- <Known limit: impact + workaround/explanation>.

### Unverified items (offline / shadow / core coverage only; not product failures)

- <Item>: <coverage>; <why not real-machine verified>; do not claim live verification.
- <...>.

## Upgrade / Rollback commands

```bash
# Upgrade (copy and adjust paths/flags as needed)
<backup / active-turn check / install command / build UI / restart note>
```

```bash
# Rollback (active install only; does not restore non-installer edits; restart/refresh note)
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

## Full Changelog

**Full Changelog**: <https://github.com/<owner>/<repo>/compare/v<prev>...v<this>>
Archive: `docs/releases/v<X.Y.Z>.md`
```

---

## 发布前 Release 自查 / Pre-release checklist

- [ ] 已阅读本模板；Release 正文与 `docs/releases/v<X.Y.Z>.md` 内容一致。
- [ ] 简体中文在前、English 在后；两语言章节顺序与事实一致。
- [ ] TL;DR 3–5 条；At a Glance 表 4 行完整（DSH 基线 / Breaking Changes / 是否重建 UI 或重跑安装 / Manifest SHA-256）。
- [ ] `[!CAUTION]` Breaking Changes 与迁移：有 Breaking 时列出影响与可复制迁移；无 Breaking 也明确说明并保留该块。
- [ ] Added / Changed & Simplified / Fixed 分类清楚；移除的旧机制写明迁移。
- [ ] Verification 严格区分 Offline/shadow/automated 与 Real-machine/live；未真机项单列并说明覆盖方式；没有 overclaim。
- [ ] 升级/回滚命令可复制，含所需授权 flag 与重启/刷新说明。
- [ ] 有 Full Changelog 链接与 `docs/releases/v<X.Y.Z>.md` 归档路径。
- [ ] 无 evidence 路径、session UUID、本机路径、用户名/组名、主机名、token。
- [ ] 旧 Release 未改写；旧 tag/release 保持完整。
- [ ] 同系列插件可复用本模板：只替换 `<...>` 占位符与事实；保持结构不变。
