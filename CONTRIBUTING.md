# Contributing and release conventions

Read the root `AGENTS.md` first. Authoritative document templates live in the workspace root's `docs/plugin-templates/` (`README_TEMPLATE.md`, `RELEASE_TEMPLATE.md`, `TOOLS_TEMPLATE.md`); do not re-create a local `docs/templates/` copy inside this repository.

## Homepage and documentation

- `README.md` (Simplified Chinese) is the primary homepage; `README.en.md` (English) mirrors it section-by-section.
- Keep READMEs focused on the current version (single top release line, no embedded changelogs or multi-version history). Target ≤ 10 KB (`README.md`) and ≤ 12 KB (`README.en.md`).
- Bundle `plugin-package/dsh-longer-turn/README.md` is a concise overview only; technical architecture and extension contracts live in `plugin-package/dsh-longer-turn/docs/DETAIL*.md`.
- User-facing tool documentation lives in `docs/TOOLS.md` and follows `TOOLS_TEMPLATE.md`.

## Release notes

- Every new release follows `RELEASE_TEMPLATE.md`: Simplified Chinese first, then English, concise (≤ 6–8 KB total), with an explicit `[!CAUTION]` Breaking Changes & Migration block when breaking changes apply.
- Archive each release at `docs/releases/v<version>.md` matching the GitHub Release body.
- Keep verification status honest and brief (1–2 lines separating automated tests from live runtime status); avoid test-count logs, sha256 dumps, or internal development jargon.

## Extension & packaging boundaries

- Keep `dsh-longer-turn` core free of hardcoded collaborator plugin names; external integrations use `registerHoldProbe(id, fn, { alwaysOwned?, autoParkOnly? })`, `registerWakeSource(sourceKind)`, `registerFinishGuard(id, fn)`, and `notifyHoldChanged(sessionId)`.
- Never add `config:` to the `turn-resident` row in `cordis.patch.yml`.
- Keep `payload/host/turn-resident/` as the canonical Host source; run `python3 scripts/sync-plugin-package.py .` to sync the runtime-only subset into `plugin-package/dsh-longer-turn/payload/` and `python3 scripts/make-manifest.py .` to update `manifest.json`.
- Before release, verify `npm pack --dry-run --json` inside `plugin-package/dsh-longer-turn` excludes `AGENTS.md`, `docs/releases/`, `docs/TOOLS.md`, and `tests/`.

## Release checklist

- [ ] Versions match across root `package.json`, `plugin-package/dsh-longer-turn/package.json`, `manifest.json`, and docs.
- [ ] `engines.dsh` matches the verified DSH baseline (`0.4.0-rc.2`) and `engines.node` is `>=22`.
- [ ] `python3 scripts/sync-plugin-package.py .` and `python3 scripts/make-manifest.py .` ran cleanly.
- [ ] Public-tree sanitization scan is clean (no local paths, usernames, UUIDs, secrets, or internal jargon).
- [ ] `cordis.patch.yml` `turn-resident` row has no `config:`.
- [ ] `npm pack --dry-run --json` contains runtime files and bundle docs only.
