import type {} from '@deepseek-ai/dsh-client-ui-context-menu/client'
/** Register the Chat Conversation target, renderers, stats, and details surface. */
import type {} from '@deepseek-ai/dsh-client-ui-file-drag/client'
import type {} from '@deepseek-ai/dsh-client-product-analytics/client'
import type { Context } from '@deepseek-ai/cordis'
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type { SessionBinding } from '@deepseek-ai/dsh-api-session-controller/client'
import { sessionDirectory } from '@deepseek-ai/dsh-api-session-controller/client/directories'
import type { GroupKey } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { createSnapshotStore, type ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-browser/client'
import type {} from '@deepseek-ai/dsh-client-ui-input-trigger/client'
// The `file` entry of `SidebarRightResourceParamsMap`, which types `{ params: { line } }` below.
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-documentpreview/client'
import { fileAddressFor } from '@deepseek-ai/dsh-util-workspace-path'
// Type-only service and declaration merges used by the apply world.
import type {} from '@deepseek-ai/dsh-client-locale/client'
// v0.1.3: hide only the DSH plugin-manager switch of the cost-guard Timeline row.
import './chat/plugin-row-guard.module.css'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client'
import type {
  ChatFlowDataInjected, ChatFlowInjected, ChatNodeInjected, ChatScrollPosition, ChatViewInjected,
  QuotaNoticeInjected, QuotaNoticeState,
} from './contract/slots.ts'
import type { ChatSnapshot } from './contract/snapshot.ts'
import { EMPTY_CHAT_SNAPSHOT } from './contract/snapshot.ts'
import { ApprovalCommand } from './chat/ApprovalCommand.tsx'
import { sessionFilePath } from './file-path.ts'
import { ChatView } from './chat/ChatView.tsx'
import { ChatFlow } from './chat/ChatFlow.tsx'
import { registerChatNodeRenderers } from './chat/register-node-renderers.ts'
import { UserContent } from './chat/UserContent.tsx'
import { ActivityPill, UsagePill } from './chat/StatsPills.tsx'
import { registerConversationNodes } from './conversation-nodes/register.ts'
import { registerFenceLayers } from './fence/register.ts'
import { QuotaNoticeHost } from './chat/QuotaNoticeHost.tsx'
import { ResidentSessionSwitch } from './chat/ResidentSessionSwitch.tsx'
import { ResidentSettings } from './settings/ResidentSettings.tsx'
import { en, ja, es, fr, de, ru, pt, NS, zh } from './locale.ts'
import { TranscriptViewRow, type TranscriptViewRowInjected } from './settings/TranscriptViewRow.tsx'
import { createChatStore } from './stores.ts'
import { TranscriptViewPolicy } from './transcript-view.ts'
import { derivePresentationPolicy } from './presentation-policy.ts'
import { CHAT_SETTINGS_NAMESPACE, DEFAULT_LINK_OPENING, DEFAULT_TRANSCRIPT_VIEW_MODE, type ChatSettings } from '../chat-settings.ts'
import { LinkOpeningRow, type LinkOpeningRowInjected } from './settings/LinkOpeningRow.tsx'
import { PerformanceUsageRow, type PerformanceUsageRowInjected } from './settings/PerformanceUsageRow.tsx'
import { PerformanceUsagePolicy } from './performance-usage.ts'
import { useTurnDataValue } from './chat/use-turn-data.ts'
import { bindDisclosure } from './chat/use-disclosure.ts'
import { useFlowHidden, useMotionHidden } from './chat/flow-motion.ts'
import { EMPTY_LIVE_STATUS, setResidentLiveStatus, setResidentNodeGate, type ResidentLiveStatus } from './resident/resident-turn.ts'
import { ResidentDrainNotice } from './chat/ResidentDrainNotice.tsx'

/** Bind group and header visibility to the viewport of one flow render. */
export const CHAT_FLOW_INJECT: ChatFlowInjected = {
  hooks: {
    groupAction: (_standard, { motion }) => function useGroupAction(hidden, reveal) {
      return useFlowHidden(hidden, reveal, motion)
    },
    groupHeaderAction: (_standard, { motion }) => function useGroupHeaderAction(ref, hidden) {
      useMotionHidden(ref, hidden, motion)
    },
  },
}

/**
 * Resolve the Host-backed Chat settings form across both installation modes.
 *
 * - shadow/runtime-package installs keep the upstream entry id `ui-chat`;
 * - profile installs mount the rebuilt package under `turn-resident-ui-chat`
 *   (the upstream entry id is disabled because Cordis rejects name overrides).
 *
 * Config forms are namespaced by Host entry id, so reading a single hardcoded
 * namespace either loses the profile config or breaks the shadow install.
 */
function chatSettingsForm(ctx: Context): ConfigForm<ChatSettings> {
  const current = ctx.configForms.get<ChatSettings>('turn-resident-ui-chat')
  const legacy = ctx.configForms.get<ChatSettings>('ui-chat')
  const describe = ctx.configForms.describe()
  const active = (): ConfigForm<ChatSettings> => {
    const namespaces = describe.getSnapshot().view?.namespaces.map(view => view.ns) ?? []
    if (namespaces.includes('turn-resident-ui-chat')) return current
    if (namespaces.includes('ui-chat')) return legacy
    return current.getSnapshot().value !== undefined ? current : legacy
  }
  return {
    getSnapshot: () => active().getSnapshot(),
    subscribe: (listener: () => void) => {
      const stopCurrent = current.subscribe(listener)
      const stopLegacy = legacy.subscribe(listener)
      return () => { stopCurrent(); stopLegacy() }
    },
    set: (field: string, value: unknown) => active().set(field, value),
  } as unknown as ConfigForm<ChatSettings>
}

/** Bind node-local sources and forward the flow's existing visibility hook. */
export const CHAT_NODE_INJECT: ChatNodeInjected = {
  hooks: {
    turnData: (_standard, { turnData }) => function useTurnData(key) {
      return useTurnDataValue(turnData, key)
    },
    disclosure: (_standard, { disclosureReset }) => bindDisclosure(disclosureReset),
    groupAction: (_standard, { useGroupAction }) => useGroupAction,
    presentation: (_standard, { usePresentation }) => usePresentation,
  },
}

/** Services required by the Chat target and its presentation registrations. */
export const inject = [
  'slots', 'sessions', 'uiWorkspace', 'uiSession', 'uiConversation', 'locale',
  'configForms', 'connection', 'remote', 'remote.session', 'sidebarRight', 'fileDrag',
]

/**
 * Mount all Chat-owned contributions.
 * @param ctx - Client root context.
 */
export function apply(ctx: Context): void {
  const quotaNotice = createSnapshotStore<QuotaNoticeState | null>(null)
  let quotaNoticeSeq = 0
  // Session-level longer-turn switch: Host setting record + RPC, default ON.
  interface ResidentSwitchEntry {
    readonly enabled: ReturnType<typeof createSnapshotStore<boolean>>
    /** Host status mainSession (root/main true; child/subagent false). */
    readonly mainSession: ReturnType<typeof createSnapshotStore<boolean>>
    /** Latest parsed Host status snapshot (draining/finish/stop fields included). */
    readonly live: ReturnType<typeof createSnapshotStore<ResidentLiveStatus>>
    binding?: SessionBinding | undefined
    stop?: (() => void) | undefined
    refresh: () => Promise<void>
    /** Authoritative enabled mutation generation (setEnabled / setting event). */
    enabledEpoch: number
    /** True once enabled has been initialized from RPC or an authoritative mutation. */
    enabledInitialized: boolean
    /** Monotonic request sequence for status polls (latest response wins). */
    statusSeq: number
  }
  // v0.0.7 global configuration namespace served by the Host plugin entry `turn-resident`.
  interface ResidentGlobalConfig { readonly globalLongTurnEnabled: boolean; readonly subagentDecisionProtocol: boolean; readonly autoFinishWhenUndecided: boolean }
  const RESIDENT_CONFIG_NAMESPACE = 'turn-resident'
  const residentConfigForm = ctx.configForms.get<{ globalLongTurnEnabled?: boolean; subagentDecisionProtocol?: boolean; autoFinishWhenUndecided?: boolean }>(RESIDENT_CONFIG_NAMESPACE)
  const readResidentConfig = (): ResidentGlobalConfig => {
    const value = residentConfigForm.getSnapshot().value
    return {
      globalLongTurnEnabled: value?.globalLongTurnEnabled !== false,
      // v0.0.8: subagent decision protocol is opt-in (default false).
      subagentDecisionProtocol: value?.subagentDecisionProtocol === true,
      // v0.1.2: auto-finish when the model is undecided is opt-in (default false).
      autoFinishWhenUndecided: value?.autoFinishWhenUndecided === true,
    }
  }
  const residentGlobal = createSnapshotStore<ResidentGlobalConfig>(readResidentConfig())
  const residentSwitchStores = new Map<string, ResidentSwitchEntry>()
  const residentNodeStoreFor = (sessionId: SessionId): object | undefined => {
    try {
      const binding = ctx.sessions.binding(sessionId)
      if (binding === undefined) return undefined
      return ctx.uiConversation.binding(binding).target('chat').getSnapshot()?.nodes
    } catch { return undefined }
  }
  const residentEffective = (entry: ResidentSwitchEntry): boolean =>
    entry.enabled.getSnapshot() && entry.mainSession.getSnapshot() && residentGlobal.getSnapshot().globalLongTurnEnabled
  const syncResidentGate = (sessionId: SessionId, entry: ResidentSwitchEntry): void => {
    setResidentNodeGate(residentNodeStoreFor(sessionId), residentEffective(entry))
  }
  const applyResidentSwitchValue = (sessionId: SessionId, enabled: boolean): void => {
    const id = String(sessionId)
    const existing = residentSwitchStores.get(id)
    if (existing !== undefined) {
      existing.enabledEpoch += 1
      existing.enabledInitialized = true
      if (existing.enabled.getSnapshot() !== enabled) existing.enabled.set(enabled)
      syncResidentGate(sessionId, existing)
    } else {
      setResidentNodeGate(residentNodeStoreFor(sessionId), enabled && residentGlobal.getSnapshot().globalLongTurnEnabled)
    }
  }
  const parseLiveStatus = (value: any): ResidentLiveStatus => {
    const wait = value?.wait !== null && typeof value?.wait === 'object' ? value.wait : {}
    const list = (...candidates: unknown[]): string[] => {
      for (const candidate of candidates) {
        if (Array.isArray(candidate)) return candidate.filter((item: unknown): item is string => typeof item === 'string')
      }
      return []
    }
    const firstString = (...candidates: unknown[]): string | null => {
      for (const candidate of candidates) {
        if (typeof candidate === 'string' && candidate !== '') return candidate
      }
      return null
    }
    const rawDeadline = [
      value?.waitDeadline, value?.deadline, value?.deadlineAt, value?.expiresAt, value?.timeoutAt,
      wait.deadline, wait.deadlineAt, wait.expiresAt, wait.timeoutAt,
    ].find((candidate: unknown) => (typeof candidate === 'number' && Number.isFinite(candidate)) || (typeof candidate === 'string' && candidate !== ''))
    let waitDeadline: number | null = null
    if (typeof rawDeadline === 'number') waitDeadline = rawDeadline < 1e12 ? rawDeadline * 1000 : rawDeadline
    else if (typeof rawDeadline === 'string') {
      const parsed = Date.parse(rawDeadline)
      if (Number.isFinite(parsed)) waitDeadline = parsed
    }
    const pendingHolds = list(value?.pendingHolds, wait.pendingHolds)
    const boundExplicit = value?.boundSources !== undefined || value?.boundHolds !== undefined || value?.holds !== undefined
      || wait.sources !== undefined || wait.boundSources !== undefined || wait.holds !== undefined
    const boundSources = boundExplicit
      ? list(value?.boundSources, value?.boundHolds, value?.holds, wait.sources, wait.boundSources, wait.holds)
      : list(value?.pendingHolds, wait.pendingHolds)
    const mode = typeof value?.mode === 'string' ? value.mode : 'off'
    const turnAuto = value?.turnAuto === true || mode === 'auto' || value?.phase === 'waiting' || value?.waitMode !== undefined
    const waitReason = firstString(value?.waitReason, value?.reason, value?.wait?.reason, value?.wait?.kind)
    const awaitUser = value?.awaitUser === true || wait.awaitUser === true || value?.awaitingUser === true || value?.waitMode === 'await-user'
    const explicitWaiting = value?.waiting === true || wait.waiting === true || value?.parked === true || value?.phase === 'waiting'
    const waiting = value?.waiting !== undefined || wait.waiting !== undefined
      ? value?.waiting === true || wait.waiting === true
      : (explicitWaiting || (mode === 'auto' && pendingHolds.length > 0))
    const waitMode = firstString(value?.waitMode, wait.waitMode)
    const wake = value?.recentWake !== null && typeof value?.recentWake === 'object' ? value.recentWake : null
    const recentWake = wake === null
      ? firstString(value?.recentWake, wait.recentWake)
      : firstString(wake.label, wake.kind)
    const emptyWakeCount = Number.isFinite(value?.emptyWakeCount) ? Math.max(0, Number(value.emptyWakeCount)) : 0
    const finishDetach = value?.finishDetach === true || wait.finishDetach === true
    const finishOutcome = value?.finishOutcome === 'complete' || value?.finishOutcome === 'gate' ? value.finishOutcome as 'complete' | 'gate' : null
    const finishReminderCount = Number.isFinite(value?.finishReminderCount) ? Math.max(0, Number(value.finishReminderCount)) : 0
    const draining = value?.draining === true
    const drainRequestedAt = typeof value?.drainRequestedAt === 'number' && Number.isFinite(value.drainRequestedAt)
      ? (value.drainRequestedAt < 1e12 ? value.drainRequestedAt * 1000 : value.drainRequestedAt)
      : null
    const drainReason = firstString(value?.drainReason, wait.drainReason)
    const gracefulStopAvailable = typeof value?.gracefulStopAvailable === 'boolean' ? value.gracefulStopAvailable : undefined
    const drainOutcome = value?.drainOutcome === 'summarized' || value?.drainOutcome === 'forced' ? value.drainOutcome as 'summarized' | 'forced' : null
    const stopRequested = value?.stopRequested === true
    const drainSummary = firstString(value?.drainSummary, wait.drainSummary)
    return {
      mode,
      pendingHolds,
      turnAuto,
      waiting,
      waitReason,
      boundSources,
      awaitUser,
      waitDeadline,
      waitMode,
      recentWake,
      emptyWakeCount,
      finishDetach,
      finishOutcome,
      finishReminderCount,
      draining,
      drainRequestedAt,
      drainReason,
      gracefulStopAvailable,
      drainOutcome,
      stopRequested,
      drainSummary,
    }
  }
  const readResidentSwitch = async (sessionId: SessionId): Promise<void> => {
    const id = String(sessionId)
    const entry = residentSwitchStores.get(id)
    const requestSeq = entry === undefined ? 0 : ++entry.statusSeq
    const epochBefore = entry?.enabledEpoch ?? 0
    const hadInitialized = entry?.enabledInitialized === true
    try {
      const result = await ctx.connection.rpc.call('/api', 'turnResident/state', { args: { sessionId } })
      if (!result.ok) return
      const raw = result.value as any
      const value = raw?.value !== undefined && typeof raw.value === 'object' && raw.value !== null ? raw.value : raw
      const current = residentSwitchStores.get(id)
      // Only the latest in-flight status request may touch live hints. Enabled
      // is restored from RPC ONLY for the initial load; once initialized, all
      // later changes are authoritative (setEnabled result + setting events),
      // so a delayed/stale poll response can never override a user toggle.
      const latest = current !== undefined && current.statusSeq === requestSeq
      const enabledFresh = current !== undefined && current === entry
        && !hadInitialized && current.enabledEpoch === epochBefore && latest
      const enabled = typeof value?.enabled === 'boolean' ? value.enabled : undefined
      if (typeof enabled === 'boolean' && enabledFresh) {
        if (!current.enabledInitialized) current.enabledInitialized = true
        if (current.enabled.getSnapshot() !== enabled) current.enabled.set(enabled)
      }
      // mainSession is a stable identity hint from the Host: child/subagent
      // sessions never present active long-turn mode or the composer switch.
      if (latest && current !== undefined && typeof value?.mainSession === 'boolean'
        && current.mainSession.getSnapshot() !== value.mainSession) {
        current.mainSession.set(value.mainSession)
      }
      if (latest && current !== undefined) syncResidentGate(sessionId, current)
      // Auto-mode live hints for the outer header (display only; events remain authoritative).
      if (latest && value !== null && typeof value === 'object') {
        const parsed = parseLiveStatus(value)
        current.live.set(parsed)
        setResidentLiveStatus(residentNodeStoreFor(sessionId), parsed)
      }
    } catch { /* keep the default/current value */ }
  }
  /** (Re)bind event + chat-store subscriptions when the session binding changes. */
  const bindResidentSwitchSubscriptions = (sessionId: SessionId, entry: ResidentSwitchEntry): void => {
    const binding = ctx.sessions.binding(sessionId)
    if (entry.binding === binding) return
    entry.stop?.()
    entry.stop = undefined
    entry.binding = binding
    if (binding === undefined) return
    const stops: Array<() => void> = []
    let stopped = false
    const stopAll = (): void => {
      if (stopped) return
      stopped = true
      for (const stop of stops.splice(0)) {
        try { stop() } catch { /* disposed binding */ }
      }
      if (entry.binding === binding) entry.binding = undefined
      if (entry.stop === stopAll) entry.stop = undefined
    }
    entry.stop = stopAll
    stops.push(binding.eventSource.subscribe(() => {
      const { change } = binding.eventSource.getSnapshot()
      if (change.kind !== 'append') return
      for (const { event } of change.entries) {
        if (event.type !== 'plugin:turn-resident/setting') continue
        const value = (event.data as { enabled?: unknown } | undefined)?.enabled
        if (typeof value === 'boolean') applyResidentSwitchValue(sessionId, value)
      }
    }))
    // A session's chat node store may load or be rebuilt after switching back;
    // keep its resident gate synchronized with this session's switch value.
    try {
      const chat = chatSource(binding)
      stops.push(chat.subscribe(() => {
        setResidentNodeGate(chat.getSnapshot().nodes, residentEffective(entry))
      }))
      setResidentNodeGate(chat.getSnapshot().nodes, residentEffective(entry))
    } catch { /* binding not loaded yet */ }
    // Host status hints (auto mode / pending holds) are RPC-pushed only to
    // active sessions; poll gently while this session entry is alive.
    const statusTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      void readResidentSwitch(sessionId)
    }, 2500)
    stops.push(() => clearInterval(statusTimer))
    // Drop subscriptions when the session binding is disposed; a later reopen
    // rebinds because the binding identity changes.
    try {
      binding.ctx.effect(() => stopAll, 'ui-chat: resident switch binding subscriptions')
    } catch { /* scope already disposed */ }
  }
  const ensureResidentSwitch = (sessionId: SessionId): ResidentSwitchEntry => {
    const id = String(sessionId)
    let entry = residentSwitchStores.get(id)
    if (entry === undefined) {
      entry = { enabled: createSnapshotStore<boolean>(true), mainSession: createSnapshotStore<boolean>(true), live: createSnapshotStore<ResidentLiveStatus>(EMPTY_LIVE_STATUS), refresh: () => readResidentSwitch(sessionId), enabledEpoch: 0, enabledInitialized: false, statusSeq: 0 }
      residentSwitchStores.set(id, entry)
    }
    bindResidentSwitchSubscriptions(sessionId, entry)
    return entry
  }
  const activateResidentSwitch = (sessionId: SessionId): void => {
    const entry = ensureResidentSwitch(sessionId)
    syncResidentGate(sessionId, entry)
    void entry.refresh()
  }
  const setResidentSwitchEnabled = async (sessionId: SessionId, enabled: boolean): Promise<void> => {
    const result = await ctx.connection.rpc.call('/api', 'turnResident/setEnabled', { args: { sessionId, enabled } })
    if (!result.ok) throw new Error(result.error?.message ?? 'turnResident/setEnabled failed')
    const value = result.value as any
    if (value?.ok === false || value?.value?.ok === false) {
      throw new Error(String(value?.reason ?? value?.value?.reason ?? 'turnResident/setEnabled rejected'))
    }
    const next = typeof value?.enabled === 'boolean' ? value.enabled : typeof value?.value?.enabled === 'boolean' ? value.value.enabled : enabled
    applyResidentSwitchValue(sessionId, next)
  }
  // v0.0.8 graceful stop: intercept the shared session.cancel used by the
  // official stop button and Esc-Esc (ui-conversation). First stop on a
  // resident-capable main session asks Host `turnResident/stop` graceful; any
  // rejection/unavailable RPC falls back to the native cancel unchanged.
  // A second stop while draining requests force, then falls back to native
  // cancel (the kernel also turns cancel into force while draining). Child
  // subagent cancels route through subagents.interruptByUser and are untouched.
  const setEntryLive = (sessionId: string, entry: ResidentSwitchEntry, next: ResidentLiveStatus): void => {
    entry.live.set(next)
    setResidentLiveStatus(residentNodeStoreFor(sessionId as SessionId), next)
  }
  const callResidentStop = async (sessionId: string, mode: 'graceful' | 'force'): Promise<any | null> => {
    try {
      const result = await ctx.connection.rpc.call('/api', 'turnResident/stop', { args: { sessionId, mode } })
      if (!result.ok) return null
      const raw = result.value as any
      const value = raw?.value !== undefined && raw?.value !== null && typeof raw.value === 'object' && typeof raw?.accepted !== 'boolean' ? raw.value : raw
      return value !== null && typeof value === 'object' && typeof value.accepted === 'boolean' ? value : null
    } catch { return null }
  }
  let stopWrapperInstalled = false
  const installResidentStopWrapper = (): void => {
    if (stopWrapperInstalled) return
    const remote = ctx.remote as any
    const service = remote?.session
    if (service === undefined || service === null || typeof service.cancel !== 'function') return
    const descriptor = Object.getOwnPropertyDescriptor(service, 'cancel')
    if (descriptor !== undefined && descriptor.configurable === false) return
    const original = service.cancel.bind(service)
    const wrapper = async (request: any) => {
      const sessionId = String(request?.sessionId ?? '')
      const entry = residentSwitchStores.get(sessionId)
      if (entry === undefined) return original(request)
      const live = entry.live.getSnapshot()
      const effective = entry.enabled.getSnapshot() && entry.mainSession.getSnapshot() && residentGlobal.getSnapshot().globalLongTurnEnabled
      if (live.draining === true) {
        const forced = await callResidentStop(sessionId, 'force')
        if (forced?.accepted === true) {
          setEntryLive(sessionId, entry, { ...live, draining: false, drainOutcome: 'forced', stopRequested: true, drainRequestedAt: null })
          return { ok: true, value: { accepted: true } }
        }
        return original(request)
      }
      // Standby/ordinary turns report gracefulStopAvailable:false (or no
      // resident context); those stops stay native and immediate.
      const graceEligible = effective && (live.gracefulStopAvailable === true
        || (live.gracefulStopAvailable === undefined && (live.mode === 'auto' || live.turnAuto || live.waiting)))
      if (graceEligible) {
        const graceful = await callResidentStop(sessionId, 'graceful')
        if (graceful?.accepted === true) {
          setEntryLive(sessionId, entry, {
            ...live, draining: true, drainReason: 'user', drainRequestedAt: Date.now(),
            stopRequested: true, drainOutcome: null,
          })
          return { ok: true, value: { accepted: true } }
        }
      }
      return original(request)
    }
    try {
      Object.defineProperty(service, 'cancel', { configurable: true, enumerable: true, writable: true, value: wrapper })
      stopWrapperInstalled = true
      ctx.effect(() => () => {
        try {
          if (descriptor !== undefined) Object.defineProperty(service, 'cancel', descriptor)
          else Reflect.deleteProperty(service, 'cancel')
        } catch { /* service already disposed */ }
        stopWrapperInstalled = false
      }, 'ui-chat: resident graceful stop wrapper')
    } catch { /* remote service is not configurable: native/kernel stop remains authoritative */ }
  }
  installResidentStopWrapper()
  ctx.effect(() => () => {
    for (const entry of residentSwitchStores.values()) entry.stop?.()
    residentSwitchStores.clear()
  }, 'ui-chat: resident session switch subscriptions')
  // Each hold is its own token, so a release can only drop the hold it was
  // issued for: one arriving after a dismissal or a later acquisition leaves
  // that newer hold alone.
  const quotaNoticeHolds = new Set<symbol>()
  const chatSources = new WeakMap<SessionBinding, ObservableSnapshot<ChatSnapshot>>()
  const quotaSubscriptions = new Set<() => Promise<void>>()
  ctx.effect(() => async () => {
    await Promise.all([...quotaSubscriptions].map(dispose => dispose()))
  }, 'ui-chat: live quota notices')
  const chatSource = (binding: SessionBinding): ObservableSnapshot<ChatSnapshot> => {
    let source = chatSources.get(binding)
    if (source === undefined) {
      // One live quota failure publishes one frame-wide notice; history
      // replacement or paging never does, because an old failure scrolling
      // back into view is not news.
      const dispose = binding.ctx.effect(() => {
        // Live quota failures are reported only while a rendering reference retains the Session's Conversation.
        const retainInfo = ctx.sessions.retainInfo(binding.sessionId)
        const retained = (): boolean => ctx.sessions.binding(binding.sessionId) === binding
          && (retainInfo.getSnapshot().retainedFacets?.conversation ?? 0) > 0
        let stopEvents: (() => void) | undefined
        const follow = (): void => {
          if (!retained()) {
            stopEvents?.()
            stopEvents = undefined
            return
          }
          stopEvents ??= binding.eventSource.subscribe(() => {
            // A dispatch in progress keeps calling copied listeners after unsubscription.
            if (!retained()) return
            const { change } = binding.eventSource.getSnapshot()
            if (change.kind !== 'append') return
            for (const { event } of change.entries) {
              if (event.type !== 'turn/end' || event.data.reason.kind !== 'error') continue
              const { code } = event.data.reason.error
              if (quotaNoticeHolds.size > 0 || (code !== 'QUOTA' && code !== 'ACCOUNT_QUOTA')) continue
              quotaNotice.set({ code, seq: ++quotaNoticeSeq })
            }
          })
        }
        const stopRetained = retainInfo.subscribe(follow)
        follow()
        return () => {
          stopRetained()
          stopEvents?.()
          chatSources.delete(binding)
          quotaSubscriptions.delete(dispose)
        }
      }, 'ui-chat: Provider binding quota notices')
      quotaSubscriptions.add(dispose)
      const target = ctx.uiConversation.binding(binding).target('chat')
      source = {
        getSnapshot: () => target.getSnapshot() ?? EMPTY_CHAT_SNAPSHOT,
        subscribe: listener => target.subscribe(listener),
      }
      chatSources.set(binding, source)
    }
    return source
  }
  registerConversationNodes(ctx)
  ctx.uiSession.provide({
    hooks: ['chat'],
    resolve: binding => ({ hooks: { chat: chatSource(binding) } }),
  })

  ctx.effect(() => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }), 'ui-chat: dictionaries')
  const t = ctx.locale.bind(NS)
  const chatStore = createChatStore()
  const chatScrollPositions = new Map<SessionId, ChatScrollPosition>()
  const chatSettings = chatSettingsForm(ctx)
  const linkOpening = createSnapshotStore(chatSettings.getSnapshot().value?.linkOpening ?? DEFAULT_LINK_OPENING)
  ctx.effect(() => chatSettings.subscribe(() => {
    const accepted = chatSettings.getSnapshot().value?.linkOpening
    if (accepted !== undefined) linkOpening.set(accepted)
  }))
  // v0.0.7 global switches: changes apply live to every mounted session; a
  // global OFF flips the resident node gate off immediately (native OFF view),
  // and a global ON restores the stored per-session opt-out state.
  ctx.effect(() => residentConfigForm.subscribe(() => {
    const next = readResidentConfig()
    const prev = residentGlobal.getSnapshot()
    if (prev.globalLongTurnEnabled === next.globalLongTurnEnabled && prev.subagentDecisionProtocol === next.subagentDecisionProtocol && prev.autoFinishWhenUndecided === next.autoFinishWhenUndecided) return
    residentGlobal.set(next)
    if (prev.globalLongTurnEnabled !== next.globalLongTurnEnabled) {
      for (const [id, entry] of residentSwitchStores) {
        syncResidentGate(id as SessionId, entry)
        void entry.refresh()
      }
    }
  }), 'ui-chat: resident global config')
  // The settings page follows the Host-served `turn-resident` namespace, so it
  // exists only while the bundle's Host plugin is active/served. The bundle
  // page registers under the bundle name; the Settings section mirrors the same
  // component for direct access and shadow verification.
  ctx.effect(() => ctx.configForms.whileServed([RESIDENT_CONFIG_NAMESPACE], () => {
    const settings = {
      getSnapshot: () => residentConfigForm.getSnapshot(),
      subscribe: (listener: () => void) => residentConfigForm.subscribe(listener),
      set: (field: string, value: unknown) => residentConfigForm.set(field, value),
    }
    const inject = () => ({ residentSettings: settings })
    const disposeBundle = ctx.slots.register({
      name: 'plugins.bundle.config', key: 'dsh-longer-turn', locale: NS, inject,
    } as any, ResidentSettings as any)
    const disposeSection = ctx.slots.register({
      name: 'settings.section', id: 'dsh-longer-turn', order: 95, label: () => t('resident.settings.title'), locale: NS, inject,
    } as any, ResidentSettings as any)
    return () => { disposeBundle(); disposeSection() }
  }), 'ui-chat: resident settings page')
  ctx.inject(['sidebarRightTabs'], (scope) => {
    const tabs = scope.sidebarRightTabs
    const browserAvailable: ObservableSnapshot<boolean> = {
      getSnapshot: () => tabs.get('browser') !== undefined,
      subscribe: listener => tabs.subscribe(listener),
    }
    scope.slots.inject('settings.general.group.interaction.item', () => scope.slots.register({
      name: 'settings.general.group.interaction.item',
      id: 'link-opening',
      order: 10,
      locale: NS,
      inject: (): LinkOpeningRowInjected => ({
        hooks: { linkOpening, browserAvailable },
        setLinkOpening: (destination) => {
          linkOpening.set(destination)
          void chatSettings.set('linkOpening', destination).catch((_error: unknown) => {
            // The local choice remains usable when persistence is unavailable.
          })
        },
      }),
    }, LinkOpeningRow))
  })
  const transcriptView = new TranscriptViewPolicy(chatSettings, 'dshDesktop' in globalThis ? 'standard' : DEFAULT_TRANSCRIPT_VIEW_MODE)
  const presentation = derivePresentationPolicy(transcriptView.mode, transcriptView.collapseTiming, transcriptView.foldedReplies, transcriptView.residentProcess)
  const performancePolicy = new PerformanceUsagePolicy(chatSettings)
  ctx.effect(() => () => { transcriptView.dispose(); performancePolicy.dispose() })
  const performanceUsage = performancePolicy.mode
  registerChatNodeRenderers(ctx, performanceUsage)
  ctx.slots.registerFactory({
    name: 'conversation.chat.user.content', scope: 'session', locale: NS,
    children: { 'conversation.chat.user.images': { kind: 'single', scope: 'session' } },
  }, UserContent)

  ctx.slots.inject('settings.general.group.display.item', () => ctx.slots.register({
    name: 'settings.general.group.display.item',
    id: 'performance-usage',
    order: 30,
    locale: NS,
    inject: (): PerformanceUsageRowInjected => ({
      hooks: { performanceUsage },
      setPerformanceUsage: (mode) => { performancePolicy.setMode(mode) },
    }),
  }, PerformanceUsageRow))

  ctx.slots.inject('settings.general.group.display.item', () => ctx.slots.register({
    name: 'settings.general.group.display.item',
    id: 'transcript-view',
    order: 12,
    locale: NS,
    inject: (): TranscriptViewRowInjected => ({
      hooks: {
        transcriptView: transcriptView.mode,
        collapseTiming: transcriptView.collapseTiming,
        foldedReplies: transcriptView.foldedReplies,
        residentProcess: transcriptView.residentProcess,
      },
      setTranscriptView: (mode) => { transcriptView.setMode(mode) },
      setCollapseTiming: (timing) => { transcriptView.setCollapseTiming(timing) },
      setFoldedReplies: (replies) => { transcriptView.setFoldedReplies(replies) },
      setResidentProcess: (mode) => { transcriptView.setResidentProcess(mode) },
    }),
  }, TranscriptViewRow))

  const connectionState = (ctx.get('connection') as ConnectionHandle).state
  const nodeSources = (binding: SessionBinding): Pick<ChatViewInjected, 'keyedHooks'> => {
    const chat = chatSource(binding)
    const conversation = ctx.uiConversation.binding(binding)
    return {
      keyedHooks: {
        chatNode: key => chat.getSnapshot().nodes.source(key),
        chatNodeBottom: key => chat.getSnapshot().nodes.bottomSource(key),
        chatNodeProcess: key => chat.getSnapshot().nodes.processSource(key),
        chatGroup: key => conversation.snapshot.getSnapshot().views.grouped('chat')?.groupSource(key as GroupKey),
      },
    }
  }

  ctx.slots.inject('conversation.chat.flow', () => ctx.slots.register({
    name: 'conversation.chat.flow', locale: NS, store: chatStore,
    children: {
      'conversation.chat.node': { kind: 'keyed', scope: 'session', inject: CHAT_NODE_INJECT },
    },
    inject: (sessionId: SessionId): ChatFlowDataInjected => {
      const binding = ctx.sessions.binding(sessionId)
      if (binding === undefined) throw new Error(`ui-chat: unknown session "${sessionId}"`)
      activateResidentSwitch(sessionId)
      return { ...nodeSources(binding), hooks: { presentation, connectionState } }
    },
  }, ChatFlow))

  ctx.slots.inject('conversation.view', () => {
    const disposeView = ctx.slots.register({
      name: 'conversation.view',
      id: 'chat',
      order: 0,
      label: () => t('view.chat'),
      locale: NS,
      children: {
        'conversation.chat.flow': { kind: 'single', scope: 'session', inject: CHAT_FLOW_INJECT },
        'conversation.chat.text-interaction': { kind: 'keyed', scope: 'session' },
        'conversation.chat.markdown.fence': { kind: 'hoc', scope: 'session' },
        'conversation.chat.aside': { kind: 'single', scope: 'session' },
      },
      store: chatStore,
      inject: (sessionId: SessionId): ChatViewInjected => {
        const binding = ctx.sessions.binding(sessionId)
        if (binding === undefined) throw new Error(`ui-chat: unknown session "${sessionId}"`)
        activateResidentSwitch(sessionId)
        const session = binding.session
        const chat = chatSource(binding)
        return {
          ...nodeSources(binding),
          fileDrag: ctx.fileDrag.actions,
          hooks: { presentation, interactionIds: ctx.uiConversation.interactions },
          dispatchInteraction: gesture => ctx.uiConversation.interactions.dispatch(sessionId, gesture),
          // Files open in the right Sidebar, not in a desktop application: the
          // content stays in the product, beside the conversation that produced
          // it. An absolute path names its file wherever the Session works. A
          // relative path resolves from the Session's directory at click time,
          // so one written before a directory move follows the move. The
          // address, `dsh-resource://file/session/<id>/<absolute path>`,
          // carries the resolved path: the opened tab keeps its file across
          // later moves. Which tab type claims the address is the Sidebar's
          // decision, not this call site's.
          // A line travels as a navigation parameter, not as part of the
          // address: the file is one piece of content whether it is opened at
          // its top or at line 400, so the same tab is revealed and told where
          // to land.
          openFile: async (path, options) => {
            const directory = sessionDirectory(ctx.sessions, sessionId)
            const url = fileAddressFor(sessionId, directory, path)
            if (options?.line === undefined) ctx.sidebarRight.openResource(url)
            else ctx.sidebarRight.openResource(url, { params: { line: options.line } })
            await Promise.resolve()
          },
          resolveFilePath: sessionFilePath(ctx, sessionId),
          openExternalLink: (url) => {
            if (linkOpening.getSnapshot() === 'sidebar' && ctx.get('sidebarRightTabs')?.get('browser') !== undefined) {
              ctx.sidebarRight.openTab('browser', { params: { url } })
            } else {
              window.open(url, '_blank', 'noopener,noreferrer')
            }
          },
          loadOlder: () => { void session.loadOlder({ deferConsumption: true }) },
          consumeOlder: () => session.consumeOlder(),
          loadThrough: seq => session.loadThrough(seq),
          loadImage: Object.assign(
            (attachment: ImageAttachmentRef) => ctx.uiConversation.imageUrl(sessionId, attachment),
            { peek: (attachment: ImageAttachmentRef) => ctx.uiConversation.peekImageUrl(sessionId, attachment) },
          ),
          chatScroll: {
            save: (position) => {
              if (position === null) chatScrollPositions.delete(sessionId)
              else chatScrollPositions.set(sessionId, position)
            },
            read: () => chatScrollPositions.get(sessionId) ?? null,
          },
          forkAt: (seq) => {
            const turn = [...chat.getSnapshot().timeline.turns.values()].find(turn => turn.end?.seq === seq)
            const messageId = turn?.data.get('turn-tail')?.closing?.finalNode.messageId
            ctx.uiWorkspace.forkSession(sessionId, (childId) => {
              ctx.get('productAnalytics')?.track('branch_session_click', { session_id: childId, parent_session_id: sessionId, ...messageId === undefined ? {} : { parent_message_id: messageId }, click_position: 'footer' })
            }, { atSeq: seq })
              .then((childId) => { ctx.uiWorkspace.openSession(childId) })
              .catch(() => {
                // Fork or child-title failure leaves the source view unchanged.
              })
          },
        }
      },
    }, ChatView)
    return disposeView
  })
  registerFenceLayers(ctx)

  // The quota notice host lives in the frame-wide layer so a notice outlives
  // the Chat panel that reported it. Its chain child lets a package with a
  // billing surface claim the one live notice without importing Chat.
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay', id: 'chat.quota-notice', locale: NS,
    children: { 'shell.quota-notice': { kind: 'chain', scope: 'root' } },
    inject: (): QuotaNoticeInjected => ({
      hooks: { notice: quotaNotice },
      dismissNotice: () => { quotaNoticeHolds.clear(); quotaNotice.set(null) },
      keepNoticeOpen: () => {
        // Nothing live to retain: later failures must still publish.
        if (quotaNotice.getSnapshot() === null) return () => {}
        const token = Symbol('ui-chat quota notice hold')
        quotaNoticeHolds.add(token)
        return () => { quotaNoticeHolds.delete(token) }
      },
    }),
  }, QuotaNoticeHost))

  // One dock entry per pill, so a plugin replaces or adds a single pill by id.
  const statPillInject = () => ({ hooks: { performanceUsage } })
  ctx.slots.inject('conversation.composer.dock', function* () {
    yield ctx.slots.register({
      name: 'conversation.composer.dock', id: 'activity', order: 0, locale: NS, inject: statPillInject,
    }, ActivityPill)
    yield ctx.slots.register({
      name: 'conversation.composer.dock', id: 'usage', order: 1, locale: NS, inject: statPillInject,
    }, UsagePill)
  })
  // The switch is an inline item on the composer's bottom stats/control row,
  // to the left of the model/effort/context controls (conversation.input.right).
  ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
    name: 'conversation.input.right', id: 'resident-switch', order: 0, locale: NS,
    inject: (sessionId: SessionId) => {
      const entry = ensureResidentSwitch(sessionId)
      return {
        residentSwitch: {
          enabled: entry.enabled,
          mainSession: entry.mainSession,
          globalEnabled: residentGlobal,
          setEnabled: (enabled: boolean) => setResidentSwitchEnabled(sessionId, enabled),
        },
      }
    },
  }, ResidentSessionSwitch))

  // Draining notice above the composer card (conversation.input.dock), shown
  // only while the current session's Host status reports draining:true.
  ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
    name: 'conversation.input.dock', id: 'resident-drain', order: 5, locale: NS,
    inject: (sessionId: SessionId) => {
      const entry = ensureResidentSwitch(sessionId)
      return { residentDrain: entry.live }
    },
  }, ResidentDrainNotice))

  ctx.slots.inject('conversation.approval.detail', () =>
    ctx.slots.register({ name: 'conversation.approval.detail' }, ApprovalCommand))

}
