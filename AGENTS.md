# AGENTS.md — dsh-longer-turn 仓库约定

本仓库是 DSH（DeepSeek Harness）插件 `dsh-longer-turn` 的公共分发仓库。先读 `CONTRIBUTING.md`。权威文档模板统一位于项目根的 `docs/plugin-templates/`（`README_TEMPLATE.md`、`RELEASE_TEMPLATE.md`、`TOOLS_TEMPLATE.md`），本仓库内不再保留 `docs/templates/` 副本。

## 文档与语言

- 默认首页 `README.md` 为**简体中文**；`README.en.md` 为英文；两者顶部互链、中文优先、章节顺序与命令块逐节对齐。
- README **不嵌入更新日志或逐版本历史**；顶部仅保留一行「最新版本」提示，完整版本说明放在 GitHub Releases 并归档至 `docs/releases/v<版本>.md`。
- 每次发版或功能变更须严格遵循项目根 `docs/plugin-templates/` 中三份模板顶部 `#` 注释的防内部话术、防膨胀与脱敏规则：
  - `README.md` ≤ 10 KB、`README.en.md` ≤ 12 KB；
  - `docs/releases/v<版本>.md` 中英双语总计 ≤ 6–8 KB；
  - `docs/TOOLS.md` 面向普通用户，调用名与默认值须与当前源码逐字核对。

## 命名 / 合规 / 打包

- 当前树统一名称 **`dsh-longer-turn`**；兼容环境为 **DSH `0.4.0-rc.2`** 与 **Node.js `>=22`**。
- 公共树不得包含本机绝对路径、用户名/组名、主机名、邮箱、token/API key、session UUID、内部证据路径或内部开发话术/测试编号。
- 根 `AGENTS.md`、`CONTRIBUTING.md`、`docs/releases/`、`docs/TOOLS.md`、`tests/` 不得进入 `plugin-package/dsh-longer-turn/` 或 npm tarball；发布前运行 `npm pack --dry-run --json` 核验。
- bundle `cordis.patch.yml` 的 `turn-resident` row **不得有 `config:`**（默认值由 Host Config schema 提供）。
- `dsh-longer-turn` 必须在 `dsh.profile.bundles` 中位于 `@deepseek-ai/dsh-timeline` 之后。
- 运行 `python3 scripts/sync-plugin-package.py .` 与 `python3 scripts/make-manifest.py .` 保持运行时 bundle 与 `manifest.json` 同步。
- 真实 `~/.dsh` 写入、安装、升级与重启 `dsh web` 须确认无活跃长任务并传入 `--allow-real-profile`。
