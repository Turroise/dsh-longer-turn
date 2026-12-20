# Contributing and release conventions

This file records the repository conventions that future sessions must follow. Read the root `AGENTS.md` first; templates live in `docs/templates/`.

## Homepage and language

- `README.md` is the **Simplified Chinese** primary homepage; `README.en.md` is the English version. Both cross-link at the top, Chinese first, and must stay **section-aligned** (same h2 count/order, same tables and command blocks).
- The homepage READMEs **do not embed a changelog or per-version release history**. Version notes live only in GitHub Releases, one release per version, and are archived at `docs/releases/v<version>.md`.
- Bundle README (`plugin-package/dsh-longer-turn/README.md`) is a description/usage document, not a changelog; technical details live in `docs/DETAIL*.md`.
- **On every release or feature change**, audit `README.md` and `README.en.md` against `docs/templates/README_TEMPLATE.md` and update both. Required structure: one-line positioning + zh/en links + 4-row top summary table (DSH baseline / intrusion level / isolated trial / reversibility) → Before/After table → capabilities & boundaries/scope disclaimer → quick start (isolated trial → real install with `[!IMPORTANT]` → daily use & key default table) → rollback/uninstall with `[!WARNING]` → `<details>` architecture & compatibility matrix → known limits & unverified items → license. No changelog, no evidence paths, no exaggerated claims.

## Release notes (bilingual, Chinese first)

**Every new release must read and follow `docs/templates/RELEASE_TEMPLATE.md`.** Write bilingual release notes (Simplified Chinese first, then English) and keep the exact template structure for each language:

1. Title + **TL;DR**
2. **At a Glance** table (4 rows: DSH baseline / Breaking Changes / whether UI rebuild or installer rerun is required / manifest SHA-256)
3. `> [!CAUTION]` **Breaking Changes & migration** (state "none" and compatibility when there are none)
4. **Added**
5. **Changed & Simplified**
6. **Fixed**
7. **Verification & Known Limits** — strictly separate Offline / shadow / automated from Real-machine / live; list unverified items separately with their offline coverage; never overclaim
8. Copyable **upgrade / rollback commands**
9. **Full Changelog** link + `docs/releases/v<version>.md`

**Rule supersession:** the old "only Highlights / Where / when it applies / Baseline three sections" rule is **superseded** by `RELEASE_TEMPLATE.md` and applies only to v0.0.7 and earlier. **Do not rewrite previously published releases.**

**Template reuse:** `docs/templates/README_TEMPLATE.md` and `docs/templates/RELEASE_TEMPLATE.md` are reusable for sibling plugin repos; copy them, replace the `<...>` placeholders, and keep the structure. When a template changes, update the root `AGENTS.md` and this file in the same change.

## Naming and sensitive content

- The project/package name is **`dsh-longer-turn`** everywhere in the current tree (including `export const name`, UI source-map comments and docs). Published git history/tags/releases are not rewritten without explicit user approval; occurrences of the former legacy name in history are audit-only.
- Public-tree content must not contain local absolute paths, local usernames/group names, hostnames, email addresses, tokens/API keys, session IDs/UUIDs, internal evidence or step-numbered workspace paths, or internal environment details.
- Run a sensitive-content scan (current tree and read-only git-history audit) before every release. Report findings without printing secret values; never rewrite history for a finding without explicit user approval.

## Packaging boundaries

- `docs/templates/`, `docs/releases/`, and root `AGENTS.md` live at the **repository root** and must **not** enter the runtime `plugin-package/dsh-longer-turn/` or the npm tarball. Do not add them to the bundle `files` list; bundle `docs/` contains only `DETAIL*.md` and existing bundle docs.
- Before release, run `npm pack --dry-run --json` in `plugin-package/dsh-longer-turn` and assert the file list contains no `AGENTS.md`, `docs/templates/`, or `docs/releases/`.
- Assert the bundle `cordis.patch.yml` `turn-resident` row has **no `config:`** (defaults come from the Host Config schema; a `config:` override makes the settings page fail to save). `scripts/install.sh` / `scripts/profile-migrate.py` detect, back up and safely clean residual profile config; home-patch overrides are reported read-only.

## Release checklist

- [ ] `docs/templates/RELEASE_TEMPLATE.md` followed for release notes; Chinese first, both languages, all required sections.
- [ ] `README.md` / `README.en.md` audited against `docs/templates/README_TEMPLATE.md`; sections aligned; no changelog; no old upgrade section; no old name.
- [ ] Versions consistent in root/bundle package.json, manifest; manifest 0 mismatch; public sanitize grep 0; current-tree old name 0.
- [ ] Sensitive scan current tree + read-only history clean or findings reported without secrets.
- [ ] Verification section separates offline/shadow/automated vs real-machine; unverified items disclosed honestly.
- [ ] `npm pack --dry-run --json` excludes `AGENTS.md`, `docs/templates/`, `docs/releases/`.
- [ ] Bundle `cordis.patch.yml` `turn-resident` row has no `config:`.
- [ ] Earlier tags/releases remain intact; no history rewrite.
- [ ] Real profile installs/upgrades/restarts follow the user's explicit approval and active-session guard.
