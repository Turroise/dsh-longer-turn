# Third-party notices

This repository contains a minimal patch against, and a rebuilt package derived from, the following open-source software. The original copyright and license notices are retained.

- **DeepSeek Harness (`@deepseek-ai/dsh`) 0.3.0-rc.2** — MIT License. Copyright (c) 2026 DeepSeek. Full text: [`LICENSES/DSH-LICENSE.txt`](LICENSES/DSH-LICENSE.txt). Applies to `payload/kernel/agent-loop-0.3.0-rc.2*`, `payload/ui/ui-chat*`, their copies under `plugin-package/dsh-longer-turn/payload/`, and `source/ui-chat/`.
- **dsh-sentinel** — BSD 3-Clause License. Copyright (c) 2026, dsh-external contributors. Full text: [`LICENSES/dsh-sentinel-BSD-3-Clause.txt`](LICENSES/dsh-sentinel-BSD-3-Clause.txt). Applies to the optional patches under `payload/optional/`.

`dsh-claude-style` and `@changfenhuang/dsh-genui` are **not** redistributed in this repository. The WebUI uses CSS custom properties and structural hooks exposed by `dsh-claude-style` when that theme is installed; no theme source code is copied here.
