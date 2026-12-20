# AGENTS.md — dsh-longer-turn 仓库约定

本仓库是 DSH（DeepSeek Harness）插件 `dsh-longer-turn` 的公共分发仓库。先读 `CONTRIBUTING.md`；模板在 `docs/templates/`。

## 文档与语言

- 默认首页 `README.md` 为**简体中文**；`README.en.md` 为英文；两者顶部互链、中文优先、逐节对齐（章节数量/顺序/表格/命令块一致）。
- README **不嵌入 changelog / 逐版本历史**；版本说明只在 GitHub Releases，并归档到 `docs/releases/v<版本>.md`。
- **每次发版或功能变更**都必须按 `docs/templates/README_TEMPLATE.md` 核对并更新 `README.md` 与 `README.en.md`（速览表、Before/After、快速开始、默认表、回滚 `[!WARNING]`、`<details>` 原理/兼容矩阵、已知限制/未真机项）。
- 候选版本尚未验证时不得在 README 中写成已发布或已真机验证；以明确状态/占位标注，最终同步时更新。

## 发布

- **每次发布前必须阅读并严格按 `docs/templates/RELEASE_TEMPLATE.md` 写中英双语 Release Notes（简体中文在前）**。
- 必填结构：TL;DR、At a Glance 表（DSH 基线 / Breaking Changes / 是否重建 UI 或重跑安装 / Manifest SHA-256）、`[!CAUTION]` Breaking Changes 与迁移、Added、Changed & Simplified、Fixed、Verification & Known Limits（离线/shadow 与真机严格分开）、可复制升级/回滚命令、Full Changelog。
- 旧的“仅 Highlights / Where / when it applies / Baseline 三节”规则已被新模板取代（仅 v0.0.7 及更早适用）；**旧 Release 不改写**。
- 同系列插件可复用 `docs/templates/` 的两份模板；复制后替换占位符并保持结构，模板变更需同步本文件与 `CONTRIBUTING.md`。
- Release 前：版本号一致、manifest 0 mismatch、公共脱敏 grep 0、旧名 0、敏感内容扫描（当前树 + 历史只读）、旧版本 tag/release 不重写、`npm pack --dry-run` 门禁通过。

## 命名 / 合规 / 打包

- 当前树统一名称 **`dsh-longer-turn`**；已发布 git 历史/tags/releases 不重写（需用户明确授权）。
- 公共树不得包含本机绝对路径、用户名/组名、主机名、邮箱、token/API key、session UUID、内部证据路径或内部环境信息；报告发现时不得打印秘密明文。
- `docs/templates/`、`docs/releases/`、根 `AGENTS.md` 放在**仓库根**，不得加入 `plugin-package/dsh-longer-turn/` 或 bundle `files`；发布前运行 `npm pack --dry-run --json` 检查不含 `AGENTS.md`、`docs/templates/`、`docs/releases/`。
- bundle `cordis.patch.yml` 的 `turn-resident` row **不得有 `config:`**（默认值由 Host Config schema 提供；加 config 会导致设置页保存被 configEditor 拒绝）。`scripts/install.sh` / `scripts/profile-migrate.py` 会检测、备份并清理旧 profile 残留 config。
- 真实 `~/.dsh` 写入、安装、升级与重启 `dsh web` 需要用户明确批准；未经批准只在 `--shadow` / `--fresh-profile` 隔离环境验证，禁止重启中断活跃会话。
