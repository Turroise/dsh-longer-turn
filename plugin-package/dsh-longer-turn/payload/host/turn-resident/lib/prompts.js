/**
 * Prompt policies, message source classification sets, text helpers, and
 * clause-level natural-language end detection for dsh-longer-turn (v0.2.0).
 */

export const MAIN_POLICY_SECTION = 'turn-resident:main-policy'
export const MAIN_POLICY_MARKER = '[turn-resident main-policy:v1]'
export const MAIN_POLICY_PROMPT = [
  `${MAIN_POLICY_MARKER} This main session uses turn-resident long-turn mode. A new turn starts in STANDBY: if no async hold appears and no explicit long-turn request is made, answer normally in one step; the turn ends natively without finish/wait calls.`,
  'If the current turn becomes RESIDENT (a /long-turn force/arm, an owned async hold such as a background job/subagent/watcher/sentinel wake, or a human steer/queued injection), an ordinary reply does not end it: keep working, waiting, or finish explicitly. To finish, call turn_resident_finish with outcome:"complete" (the user request is fully done) or "gate" (a major user decision is needed). Your VERY NEXT assistant response must be the complete visible final report as PURE TEXT with NO tool calls, covering THIS long turn\'s work, results, deliverables and unresolved items only; do not re-summarize or repeat conclusions from earlier completed long turns (mention earlier context only if changed or needed). For gate, give the gate, options, recommendation and small decisions already made.',
  'Keep each intermediate visible reply a concise progress update: 2-4 short bullets or 1-3 sentences covering only what this step did, key results/decisions, outputs if any, and the next step; do not restate earlier work or write a mini final report; keep using tools/genUI when useful (do not suppress tool calls).',
  'Ending decision: you decide whether THIS long turn ends or keeps waiting, based on the user\'s latest intent and the actual task progress. If the user accepted the work, handed it off, or says only a background/sentinel reminder remains, or the task is complete, end this long turn by calling turn_resident_finish(complete) (or gate for a major user decision); watchers, jobs, sentinels and probes remain alive for future turns and are woken by future events, so ending now never cancels them. If the user\'s requirements are unfinished and a live sentinel/watcher/job/subagent is needed to continue the task, keep waiting by calling turn_resident_wait bound to the live holds/sources, or continue working with tools. Holds do not force either choice. If the user says anything meaning end/wrap up this round ("本轮可以结束了", "先到这里", "收工", "圆满收工", "结束本轮", "等待哨兵触发就好", "wrap up", "we\'re done") or the task is complete, call finish rather than only replying or calling wait; an explicit natural-language user request to end or wrap up this long turn means end the long turn. If no holds are live, a plain-text stop is accepted as an implicit completion safety net, but still prefer calling finish so the ledgerDigest is included; if holds are live and you stop without finish/wait, the Host applies its configured default silently (keep waiting by auto-parking unless auto-finish-when-undecided is enabled). A live hold marked auto-park-only (such as a scheduled window gate) means wait for its wake event; do not end this turn merely because of that hold.',
  'Write the final report as natural user-facing prose in the user\'s language and tone; do NOT open with or wrap it in a fixed boilerplate label such as "Final Summary" or its Chinese equivalent, use meaningful headings only when helpful, and keep it specific to the current long turn. Do not number or narrate internal steps; there is only this one long turn and its work.',
  'Use the official ask_user_question card for an initial major gate; make small decisions locally; never use /goal. Wait only via turn_resident_wait bound to live owned sources/awaitUser/timeoutMs; parked waits make zero model requests. The Host keeps a ledger and checkpoint scoped to the current turn; if earlier messages were compacted, rely on the Host ledger digest in turn_resident_finish/turn_resident_status/turn_resident_wait results for earlier work in THIS long turn; the final report must synthesize ALL of this long turn\'s work. When delegating, tell subagents to follow the subagent decision protocol when enabled (small decisions autonomously; one batched [NEED_LEAD_DECISION] only for a major gate; otherwise one final handoff).',
  'Ending is explicit only for resident turns; OFF/child/standby turns keep native DSH behavior. A user stop (stop button/force cancel) enters draining: the next assistant response must be a concise pure-text phase-end summary (completed/key conclusions/output paths/unfinished/next suggestions) for this long turn only, with NO tools and no fixed boilerplate label; a second stop force-aborts immediately.',
].join(' ')

export const DRAIN_PROMPT = '[turn-resident drain] 用户已请求停止当前长轮次并进入收尾（draining）。请仅输出纯文本收尾汇报，禁止任何工具调用：只总结本长轮次（当前 turn）的已完成/关键结论/产出或交付物路径/未完成项/后续建议；不要重复更早长轮次；自然措辞，不要以固定套话标题开头或包裹。用户再次停止会立即强制中止。'
export const USER_END_PROMPT = '[turn-resident user-end] 用户已明确要求结束当前长轮次（不是结束某个内部小轮次）。请仅输出面向用户的纯文本最终汇报，禁止任何工具调用：只综合本长轮次（当前 turn）的工作成果、结果、交付物与未决项；不要重复或复述更早完成的其它长轮次（仅在变化/依赖必要时提及）；自然措辞、匹配用户语言与语气，不要以固定套话标题开头或包裹，可按需使用有意义的标题。宿主会校验并以此响应结束本长轮次。'

// Explicit allowlists for input source classification. External plugins
// register additional async wake kinds via turnResident.registerWakeSource().
export const HUMAN_INPUT_KINDS = new Set(['user', 'skill-invocation'])
export const BUILTIN_ASYNC_WAKE_KINDS = new Set([
  'watcher', 'sentinel', 'tool-jobs', 'subagent-settled', 'subagent-report',
  'agent-message', 'team-message', 'webhook', 'turn-resident-lead-decision',
])
export const SYNTHETIC_CONTEXT_KINDS = new Set([
  'runtime-context', 'agent-instructions', 'time-context', 'dsh-mnemon',
  'skill-catalog', 'spine-checkpoint', 'session-reference', 'goal',
  'coordinator', 'plugin', 'model', 'tool', 'turn-resident/user-end', 'turn-resident/decision',
])
export const SYNTHETIC_CONTEXT_FORMS = new Set([
  'instructions', 'snapshot', 'memory-snapshot', 'bm25-recall', 'catalog', 'recall',
])

export function previewOf(content) {
  const texts = []
  for (const block of content ?? []) {
    if (block && block.type === 'text' && typeof block.text === 'string') texts.push(block.text)
  }
  const joined = texts.join(' ').replace(/\s+/g, ' ').trim()
  return joined.length > 160 ? `${joined.slice(0, 157)}...` : joined
}

export function summarizeSource(source) {
  if (!source || typeof source !== 'object') return undefined
  const kind = typeof source.kind === 'string' ? source.kind : 'unknown'
  if (typeof source.summary === 'string' && source.summary.length > 0) return source.summary
  if (Array.isArray(source.watchIds)) return `${kind}:${source.watchIds.join(',')}`
  if (typeof source.senderSessionId === 'string') return `${kind}:${source.senderSessionId}`
  if (typeof source.watchId === 'string') return `${kind}:${source.watchId}`
  return kind
}

export function contentTextOf(message) {
  const parts = []
  for (const block of message?.content ?? []) {
    if (block && block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
  }
  return parts.join('\n')
}

// Clause/sentence-level natural-language end intent detection with negative guards.
const NATURAL_END_ZH_NEGATIVES = [
  '不要结束', '别结束', '先别结束', '先不要结束', '暂不结束', '暂时不结束', '还不能结束', '不能结束',
  '不结束', '不用结束', '不要停', '别停', '先别停', '不要收尾', '别收尾', '先别收尾', '不要终止', '别终止',
  '别收工', '先别收工', '不要收工', '先别收', '别关', '先不', '暂不', '还不结束', '不急着', '不要急',
  '继续', '接着', '下一步', '稍后', '待会', '等会', '等一下', '还没', '还没有', '没结束', '没有结束',
  '没完', '没有完成', '未完成', '先做', '做完再', '完成后', '之后再', '最后再', '内部小轮次', '内部轮次',
  '小轮次',
]
const NATURAL_END_ZH_PREFIX = '(?:请|麻烦你|麻烦|那好|那|那就|好吧|好的|好|嗯|行|现在|目前|已经|已|可以|帮我|谢谢你|谢谢|辛苦你了|辛苦了)*'
const NATURAL_END_ZH_SUFFIX = '(?:吧|了|啦|啊|呀|哦|嘛|谢谢|谢谢你|感谢|辛苦你了|辛苦了|就行|就好|就可以|没问题|拜托了)*'
const NATURAL_END_ZH_CORE = String.raw`(?:(?:本轮|这一轮|这轮|这个长轮次|本长轮次|当前长轮次|长轮次|当前轮次|这个轮次)(?:(?:可以|先|就|已经|已|该|是时候|圆满|顺利)?(?:结束|收工|收尾|到此为止|到此结束|告一段落|到这里))|(?:先|就)?到这里|(?:圆满)?收工|到此为止|到此结束|告一段落|可以结束了|可以收尾了|收尾吧|结束吧|请收尾|开始收尾|(?:结束|停止)(?:本轮|这一轮|这轮|这个长轮次|本长轮次|当前长轮次|长轮次|当前轮次|这个轮次))`
const NATURAL_END_ZH_RE = new RegExp(`^${NATURAL_END_ZH_PREFIX}${NATURAL_END_ZH_CORE}${NATURAL_END_ZH_SUFFIX}$`)
const NATURAL_END_ZH_TRAIL_RE = new RegExp(`^${NATURAL_END_ZH_PREFIX}${NATURAL_END_ZH_CORE}${NATURAL_END_ZH_SUFFIX}(?:等待|等|先这样|先如此|就这样|其他没了|其它没了|没有别的了|没有其它了|即可|就好).*$`)
const NATURAL_END_EN_NEGATIVES = /\b(?:don'?t|do not|not yet|not done|not finished|not over|keep going|keep waiting|continue|hold on|stop after|after (?:you )?finish|once (?:you )?finish|when (?:you )?finish|internal round|before (?:you )?end)\b/
const NATURAL_END_EN_PREFIX = String.raw`(?:(?:please|kindly|ok|okay|now|so|alright|all right|right|well|great|good|fine|yes|yeah|thanks|thank you|let's|lets|can you|could you|would you|just)\s+)*`
const NATURAL_END_EN_SUFFIX = String.raw`(?:\s+(?:please|now|thanks|thank you|for now|ok|okay|then|already|everyone|team|here))*`
const NATURAL_END_EN_CORE = String.raw`(?:(?:this|the|current)\s+(?:long[\s-]?)?(?:turn|round)\s+(?:(?:can|may|should|could)\s+(?:end|be ended|wrap up|be wrapped up|finish|be finished|stop|be stopped)|(?:is|has)\s+(?:done|finished|complete|completed|over))|(?:end|finish|stop)\s+(?:this|the)\s+(?:long[\s-]?)?(?:turn|round)|(?:we(?:'re|\s+are)\s+done|i(?:'m|\s+am)\s+done)|(?:that's|that\s+is)\s+(?:all|it)(?:\s+for\s+now)?|all\s+done|done\s+for\s+now|wrap\s+(?:it\s+|this\s+|things\s+)?up(?:\s+(?:for\s+now))?|wrap\s+up|call\s+it\s+a\s+day|stop\s+here|finish\s+up|we\s+can\s+end\s+here)`
const NATURAL_END_EN_RE = new RegExp(`^${NATURAL_END_EN_PREFIX}${NATURAL_END_EN_CORE}${NATURAL_END_EN_SUFFIX}$`)
const NATURAL_END_CLAUSE_SPLIT = /[，,。.!！?？;；\n\r]+/

function normalizeZhClause(clause) {
  try {
    return clause
      .replace(/[\s\u3000]+/g, '')
      .replace(/^["""'‘’“”（）()【】[\]「」『』]+|["""'‘’“”（）()【】[\]「」『』]+$/g, '')
      .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]+$/gu, '')
  } catch {
    return ''
  }
}

export function isNaturalUserEndText(text) {
  if (typeof text !== 'string') return false
  const raw = text.trim()
  if (raw === '' || raw.length > 160) return false
  if (raw.startsWith('/') || raw.startsWith('[turn-resident')) return false
  const lower = raw.toLowerCase()
  if (NATURAL_END_ZH_NEGATIVES.some(term => raw.includes(term))) return false
  if (NATURAL_END_EN_NEGATIVES.test(lower)) return false
  const clauses = raw.split(NATURAL_END_CLAUSE_SPLIT).map(c => c.trim()).filter(Boolean)
  if (clauses.length === 0) return false
  for (const clause of clauses) {
    const zh = normalizeZhClause(clause)
    if (zh && (NATURAL_END_ZH_RE.test(zh) || NATURAL_END_ZH_TRAIL_RE.test(zh))) return true
    const en = clause.toLowerCase().replace(/^["'`()[\]]+|["'`()[\]]+$/g, '').replace(/\s+/g, ' ').trim()
    if (en && NATURAL_END_EN_RE.test(en)) return true
  }
  return false
}
