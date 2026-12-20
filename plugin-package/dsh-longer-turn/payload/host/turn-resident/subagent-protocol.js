/**
 * Low-coupling subagent decision protocol module (v0.0.8).
 *
 * Owns only the child/subagent system-prompt contract and the
 * turn_resident_lead_decision tool/delivery. It never touches the main
 * long-turn ledger, wait, finish, stop, or checkpoint state. The tool is
 * registered unconditionally (static tool schema); when the setting is off the
 * handler returns { delivered:false, reason:'disabled' }. The prompt decision
 * is frozen per child turn so a live settings change applies next turn and the
 * system prompt prefix stays static within a turn.
 */
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const SUBAGENT_PROTOCOL_SECTION = 'turn-resident:subagent-decision-protocol'
export const SUBAGENT_PROTOCOL_MARKER = '[turn-resident subagent-decision-protocol]'
export const SUBAGENT_PROTOCOL_PROMPT = [
  `${SUBAGENT_PROTOCOL_MARKER} You are a child/subagent session. Make small decisions autonomously and record the options considered, the chosen path, and the reason in your handoff/final report. Do NOT send one message per question or per-status pings to the lead.`,
  'Only for a genuine major gate (destructive/irreversible action, conflicting requirements, budget/scope/architecture choice that needs user sign-off, or a blocker the lead must resolve) send ONE batched message to the lead, prefixed `[NEED_LEAD_DECISION]`, containing: context, options, your recommendation, and the small decisions you already made. Use the `turn_resident_lead_decision` tool when available.',
  'If there is no major gate, finish the delegated work and send one final handoff summary (results, deliverables, decisions/reasons, unresolved items); do not send intermediate status pings.',
].join(' ')

function jsonSafe(value) {
  try {
    return JSON.parse(JSON.stringify(value, (_key, item) => {
      if (typeof item === 'bigint') return item.toString()
      if (typeof item === 'number' && !Number.isFinite(item)) return null
      if (item instanceof Error) return { name: item.name, message: item.message }
      if (typeof item === 'function') return undefined
      return item
    }))
  } catch {
    return { error: 'json-unsafe' }
  }
}

/**
 * Register the module on a Host plugin context.
 * @param {object} deps
 * @param {object} deps.ctx plugin context (tools + optional systemPrompt)
 * @param {() => boolean} deps.readEnabled live subagentDecisionProtocol flag
 * @param {(session) => boolean} deps.isMainSession main-session predicate
 * @param {(agent) => ({state:any, agent:any, sessionId:string}|null)} deps.resolveParentMain
 * @param {(message:string) => void} [deps.warn]
 */
export function registerSubagentProtocol(deps) {
  const { ctx, readEnabled, isMainSession, resolveParentMain } = deps
  const warn = typeof deps.warn === 'function' ? deps.warn : () => {}
  const frozen = new Map()
  const offs = []
  const disposers = []

  function promptActive(session) {
    if (!session || typeof session.id !== 'string') return false
    if (isMainSession(session)) return false
    if (!frozen.has(session.id)) {
      // First observation in a child turn: freeze the configuration for the
      // whole turn. Later settings changes apply at the next turn/start.
      let enabled = false
      try { enabled = readEnabled() === true } catch { /* default false */ }
      frozen.set(session.id, enabled)
    }
    return frozen.get(session.id) === true
  }

  offs.push(ctx.on('session/event', (session, event) => {
    try {
      if (!session || typeof session.id !== 'string') return
      if (event?.type === 'turn/start') {
        if (isMainSession(session)) return
        let enabled = false
        try { enabled = readEnabled() === true } catch { /* default false */ }
        frozen.set(session.id, enabled)
      }
    } catch { /* contained */ }
  }))
  offs.push(ctx.on('agent/disposed', ({ agent } = {}) => {
    const id = agent?.session?.id
    if (typeof id === 'string') frozen.delete(id)
  }))

  function findOwner(agent) {
    try {
      if (!agent || isMainSession(agent.session)) return null
      const parent = resolveParentMain(agent)
      if (!parent || !parent.agent) return null
      return parent
    } catch {
      return null
    }
  }

  function deliverLeadDecision(agent, args) {
    const base = { delivered: false, reason: null }
    if (readEnabled() !== true) {
      return { ...base, reason: 'disabled', hint: 'The subagent decision protocol setting is off.' }
    }
    if (!agent || isMainSession(agent.session)) {
      return { ...base, reason: 'not-subagent', hint: 'Only child/subagent sessions can send [NEED_LEAD_DECISION] to a main parent session.' }
    }
    const parent = findOwner(agent)
    if (!parent) {
      return { ...base, reason: 'no-parent', hint: 'No live parent/main session exists for this child session; finish the delegated work with a normal final handoff instead.' }
    }
    const context = typeof args?.context === 'string' && args.context.trim() !== '' ? args.context.trim() : ''
    if (context === '') {
      return { ...base, reason: 'missing-context', hint: 'Provide the gate context, options, recommendation and small decisions already made.' }
    }
    const lines = ['[NEED_LEAD_DECISION]', context]
    if (Array.isArray(args?.options) && args.options.length > 0) {
      lines.push(`Options: ${args.options.map(item => typeof item === 'string' ? item : JSON.stringify(item)).join(' | ')}`)
    }
    if (typeof args?.recommendation === 'string' && args.recommendation.trim() !== '') {
      lines.push(`Recommendation: ${args.recommendation.trim()}`)
    }
    if (Array.isArray(args?.smallDecisions) && args.smallDecisions.length > 0) {
      lines.push(`Small decisions already made: ${args.smallDecisions.map(item => typeof item === 'string' ? item : JSON.stringify(item)).join(' | ')}`)
    }
    if (typeof args?.reason === 'string' && args.reason.trim() !== '') {
      lines.push(`Reason: ${args.reason.trim()}`)
    }
    const message = createUserMessage({
      content: [{ type: 'text', text: lines.join('\n') }],
      source: {
        kind: 'turn-resident-lead-decision',
        form: 'relay',
        senderSessionId: agent.session.id,
        label: 'need-lead-decision',
        summary: 'NEED_LEAD_DECISION',
        batch: true,
      },
    })
    const targetState = parent.state ?? null
    const targetAgent = parent.agent
    const open = targetState ? targetState.turnOpen === true : targetAgent.status === 'running'
    try {
      if (open) targetAgent.steer(message)
      else targetAgent.followup(message)
    } catch (error) {
      return { ...base, reason: `route-failed: ${String(error)}`, parentSession: parent.sessionId }
    }
    return {
      delivered: true,
      messageId: message.id,
      targetSessionId: parent.sessionId,
      targetTurn: targetState?.turn ?? null,
      mode: open ? 'same-turn' : 'followup',
      sourceKind: 'turn-resident-lead-decision',
      batch: true,
    }
  }

  try {
    disposers.push(ctx.tools.register(defineTool({
      name: 'turn_resident_lead_decision',
      host: 'independent',
      description: 'Child/subagent sessions only: send ONE batched [NEED_LEAD_DECISION] message to the parent/main session for a genuine major gate (context, options, recommendation, small decisions already made). Do not use for small decisions or status pings. Routes into the parent main long turn as a same-turn internal step when it is open/parked, or followup when idle; returns delivered:false with no-parent/not-subagent/disabled otherwise.',
      parameters: {
        context: { type: 'string', required: true, description: 'Gate context: what decision is needed and why.' },
        options: { type: 'array', items: { type: 'string' }, description: 'Concrete options for the lead/user.' },
        recommendation: { type: 'string', description: 'Your recommended option and why.' },
        smallDecisions: { type: 'array', items: { type: 'string' }, description: 'Small decisions already made autonomously (choice + reason).' },
        reason: { type: 'string', description: 'Optional short machine-readable reason.' },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            delivered: { type: 'boolean', required: true },
            reason: { type: 'string' },
            messageId: { type: 'string' },
            targetSessionId: { type: 'string' },
            targetTurn: { type: 'number' },
            mode: { type: 'string' },
            hint: { type: 'string' },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args, exec) {
        return jsonSafe(deliverLeadDecision(exec?.agent, args ?? {}))
      },
    })))
  } catch (error) {
    warn(`turn-resident: subagent tool registration failed: ${String(error)}`)
  }

  let disposePrompt = null
  try {
    if (typeof ctx.inject === 'function') {
      ctx.inject(['systemPrompt'], (promptCtx) => {
        try {
          disposePrompt = promptCtx.systemPrompt.section({
            name: SUBAGENT_PROTOCOL_SECTION,
            order: promptCtx.systemPrompt.getSectionOrder('PLAN_POLICY') + 11,
            replacement: '',
            retirement: 'The turn-resident subagent decision protocol no longer applies.',
            text: (context) => {
              const session = context?.session ?? context?.agent?.session
              return promptActive(session) ? SUBAGENT_PROTOCOL_PROMPT : ''
            },
          })
        } catch (error) {
          warn(`turn-resident: subagent prompt section failed: ${String(error)}`)
        }
      })
    }
  } catch (error) {
    warn(`turn-resident: subagent prompt injection failed: ${String(error)}`)
  }

  return {
    deliverLeadDecision,
    promptActive,
    dispose() {
      if (typeof disposePrompt === 'function') {
        try { disposePrompt() } catch { /* contained */ }
        disposePrompt = null
      }
      for (const off of offs.splice(0)) {
        try { off() } catch { /* contained */ }
      }
      for (const dispose of disposers.splice(0)) {
        try { dispose() } catch { /* contained */ }
      }
      frozen.clear()
    },
  }
}
