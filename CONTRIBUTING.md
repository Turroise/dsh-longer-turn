# Contributing and release conventions

This file records the repository conventions that future sessions must follow.

## Homepage and language

- `README.md` is the **Simplified Chinese** primary homepage; `README.en.md` is the English version. Both cross-link at the top, Chinese first.
- The homepage READMEs **do not embed a changelog or per-version release history**. Version notes live only in GitHub Releases, one release per version.
- Bundle README (`plugin-package/dsh-longer-turn/README.md`) also stays a description/usage document, not a changelog; technical details live in `docs/DETAIL*.md`.

## Release notes (bilingual, Chinese first)

Every new GitHub Release uses bilingual release notes: **Simplified Chinese first, then English**, and contains **only** these three sections for each language, in this order:

1. `Highlights` / `亮点`
2. `Where / when it applies` / `适用范围`
3. `Baseline` / `基线`

Do not rewrite previously published releases.

## Naming and sensitive content

- The project/package name is **`dsh-longer-turn`** everywhere in the current tree (including `export const name`, UI source-map comments and docs). Published git history/tags/releases are not rewritten without explicit user approval; occurrences of the former legacy name in history are audit-only.
- Public-tree content must not contain local absolute paths, local usernames/group names, hostnames, email addresses, tokens/API keys, session IDs/UUIDs, internal evidence or step-numbered workspace paths, or internal environment details.
- Run a sensitive-content scan (current tree and read-only git-history audit) before every release. Report findings without printing secret values; never rewrite history for a finding without explicit user approval.
