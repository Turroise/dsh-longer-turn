# dsh-longer-turn

Event-driven resident single-turn execution and collapsible process presentation for DeepSeek Harness (DSH 0.3.0-rc.3).

- One DSH turn across subagent messages, background jobs, human input, watchers and sentinel events; waiting makes zero model requests.
- Explicit finish protocol: call `turn_resident_report_submit` for coverage, then write the final report as a separate pure-text, tool-free assistant response; it must cover every output-producing step of the turn. This two-step report also stays outside the collapsed process on dsh-Go mobile clients (behavioral compatibility only; no dsh-Go code copied).
- Two-level WebUI folding built into a rebuilt `ui-chat`: per-response process entries collapse as they settle, and the outer process collapses after a qualified report. Collapsed nodes stay mounted so GenUI state survives.

Install into a DSH profile as a bundle (`dsh-longer-turn` in `dsh.profile.bundles`) via the package installer in this repository. The Plugins page lists it under Installed plugins with its component rows and switches; turning the bundle off restores the built-in `agent-loop` and `ui-chat` rows.

See [`docs/DETAIL.md`](docs/DETAIL.md) for the full description.
## v0.0.3

- Outer task container header with accurate status and total duration from real turn events.
- Cumulative and per-round statistics (rounds, thinking, output, tool calls, records) derived from real session entries; totals equal the sum of rounds.
- Bounded scrolling process body per internal round with scrollbar and fade masks; round collapse hides only process, keeping visible output text and footer stats.
- Per-session plugin switch below the composer (default on, persisted in `plugin:turn-resident/setting`; ON does not auto-enable resident mode; OFF fail-opens the session).
- Removed extra vertical rails; `dsh-claude-style` 0.23.2/0.23.3 used as a behavioral/visual reference and via public CSS custom properties only (MIT, Copyright (c) 2026 Nwflower; no theme source or Sodium/PolyForm Shield code is copied).

