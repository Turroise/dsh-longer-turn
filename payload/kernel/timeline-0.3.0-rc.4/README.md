# Vendored @deepseek-ai/dsh-timeline 0.3.0-rc.4 (timeline retry guard)

This directory vendors the DSH runtime package `@deepseek-ai/dsh-timeline`
**0.3.0-rc.4** so that the Timeline guard fix ships with `dsh-longer-turn`
instead of relying on a separate local runtime patch.

## Provenance

- Upstream package: `@deepseek-ai/dsh-timeline` 0.3.0-rc.4 (MIT; see `LICENSE`).
- `package.json`, `icon.svg`, `cordis.patch.yml`, `locale/*.json` (8 files) and
  `lib/client.js` are copied unchanged from the upstream package.
- `lib/index.js` is a **modified copy** of upstream `lib/index.js` with the
  timeline retry guard applied (see below).
- `src/`, `lib/types/`, source maps and `node_modules/` are intentionally
  omitted to keep the bundle small; runtime files only.

## Patch summary (`lib/index.js`)

1. **Pause scheduling while parked** — `getTurnResidency().parked` plus the
   `agent/parked` / `agent/unparked` events pause scheduled Timeline reports
   while a long turn is parked, and re-arm them when it is unparked.
2. **Bounded retry with backoff** — summary failures now retry at most
   3 times (1 min, 2 min, 4 min backoff) instead of retrying forever; retry
   state resets on success, turn start and idle.
3. **Finish/usage diagnostics** — a non-`stop` summary finish now reports
   `finishKind`, `usage`, `maxTokens` and input `bytes` in the error message
   to make truncation/failure diagnosis actionable.

## Integration

`dsh-longer-turn`'s bundle patch disables the official `timeline-experimental`
row inserted by `@deepseek-ai/dsh-timeline` and mounts this vendored copy as
`turn-resident-timeline` via a relative path, so DSH client-modules resolves
the package identity (and `lib/client.js`) from this directory's `package.json`.
`dsh-longer-turn` must appear after `@deepseek-ai/dsh-timeline` in
`dsh.profile.bundles` for the disable row to take effect.

License: MIT (upstream `@deepseek-ai/dsh-timeline`); see `LICENSE`.
