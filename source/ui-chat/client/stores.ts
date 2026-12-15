/** Per-Session Chat view store. */
import { defineStore, type EngineStoreHandle } from '@deepseek-ai/dsh-client-store'
import type {
  ChatStoreState, ResidentEntryViewEntry, ResidentOuterViewEntry, ResidentRoundViewEntry, TurnProcessViewEntry,
} from './contract/store.ts'
import type { TurnProcessSpec } from './contract/turn-process.ts'

type ChatActions = {
  setTurnProcessOpen: (
    draft: ChatStoreState,
    turn: number,
    answerStep: number,
    open: boolean,
  ) => void
  setResidentEntryOpen: (draft: ChatStoreState, turn: number, step: number, open: boolean) => void
  setResidentOuterOpen: (draft: ChatStoreState, turn: number, reportKey: number, open: boolean) => void
  setResidentRoundOpen: (draft: ChatStoreState, turn: number, round: number, open: boolean) => void
}

/**
 * Resolve the manual disclosure choice for one Turn.
 * @param state - Chat store snapshot.
 * @param turn - owning Turn.
 * @returns the Turn's stored entry, when present.
 */
export function storedTurnProcessEntry(
  state: Readonly<ChatStoreState>,
  turn: number,
): Readonly<TurnProcessViewEntry> | undefined {
  return state.turnProcesses.find(entry => entry.turn === turn)
}

/**
 * Whether a foldable Turn's process is open: the reader's choice for the current answer generation
 * wins; otherwise the latest completed Turn stays open until the next input, and older Turns fold.
 * @param state - Chat store snapshot.
 * @param spec - the Turn's process specification.
 * @param defaultOpen - whether this Turn is exempt from automatic folding.
 * @returns the effective open state.
 */
export function turnProcessOpen(
  state: Readonly<ChatStoreState>,
  spec: Pick<TurnProcessSpec, 'turn' | 'answerStep'>,
  defaultOpen: boolean,
): boolean {
  const stored = storedTurnProcessEntry(state, spec.turn)
  if (stored === undefined || stored.answerStep !== (spec.answerStep ?? 0)) return defaultOpen
  return stored.collapsed !== true
}

/**
 * Create the Chat view store handle.
 * @returns a handle instantiated once per rendered Session scope.
 */
export function residentEntryOpen(
  state: Readonly<ChatStoreState>,
  turn: number,
  step: number,
  defaultOpen: boolean,
): boolean {
  const stored = state.residentEntries.find(entry => entry.turn === turn && entry.step === step)
  return stored === undefined ? defaultOpen : stored.open
}

export function residentOuterOpen(
  state: Readonly<ChatStoreState>,
  turn: number,
  reportKey: number,
  defaultOpen: boolean,
): boolean {
  const stored = state.residentOuters.find(entry => entry.turn === turn && entry.reportKey === reportKey)
  return stored === undefined ? defaultOpen : stored.open
}

export function residentRoundOpen(
  state: Readonly<ChatStoreState>,
  turn: number,
  round: number,
  defaultOpen: boolean,
): boolean {
  const stored = state.residentRounds.find(entry => entry.turn === turn && entry.round === round)
  return stored === undefined ? defaultOpen : stored.open
}

export function createChatStore(): EngineStoreHandle<ChatStoreState, ChatActions> {
  return defineStore({
    init: (): ChatStoreState => ({ turnProcesses: [], residentEntries: [], residentOuters: [], residentRounds: [] }),
    actions: {
      setResidentEntryOpen: (draft, turn, step, open) => {
        const index = draft.residentEntries.findIndex(entry => entry.turn === turn && entry.step === step)
        const next: ResidentEntryViewEntry = { turn, step, open }
        if (index < 0) draft.residentEntries.push(next)
        else draft.residentEntries[index] = next
      },
      setResidentOuterOpen: (draft, turn, reportKey, open) => {
        const index = draft.residentOuters.findIndex(entry => entry.turn === turn && entry.reportKey === reportKey)
        const next: ResidentOuterViewEntry = { turn, reportKey, open }
        if (index < 0) draft.residentOuters.push(next)
        else draft.residentOuters[index] = next
      },
      setResidentRoundOpen: (draft, turn, round, open) => {
        const index = draft.residentRounds.findIndex(entry => entry.turn === turn && entry.round === round)
        const next: ResidentRoundViewEntry = { turn, round, open }
        if (index < 0) draft.residentRounds.push(next)
        else draft.residentRounds[index] = next
      },
      setTurnProcessOpen: (draft, turn, answerStep, open) => {
        const index = draft.turnProcesses.findIndex(entry => entry.turn === turn)
        const next = (open ? { turn, answerStep } : { turn, answerStep, collapsed: true }) satisfies TurnProcessViewEntry
        if (index < 0) draft.turnProcesses.push(next)
        else draft.turnProcesses[index] = next
      },
    },
  })
}
