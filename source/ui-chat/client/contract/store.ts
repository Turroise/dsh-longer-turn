/** Chat-owned per-Session view state. */

/** Tool call identity as carried by Chat nodes. */
export type ToolCallId = string

/** One manual whole-Turn disclosure choice for a Turn answer generation. */
export interface TurnProcessViewEntry {
  readonly turn: number
  readonly answerStep: number
  /** Explicitly collapsed; absent means explicitly opened. */
  readonly collapsed?: true
}

/** One manual entry disclosure choice for the resident two-level presentation. */
export interface ResidentEntryViewEntry {
  readonly turn: number
  readonly step: number
  /** Explicit reader choice; absent follows the settled default. */
  readonly open: boolean
}

/** One manual outer process disclosure choice keyed by its qualified report. */
export interface ResidentOuterViewEntry {
  readonly turn: number
  /** Qualified report identity (reportSeq); a new report restores the default. */
  readonly reportKey: number
  readonly open: boolean
}

/** Per-Session state shared only by the Chat view and details surface. */
export interface ChatStoreState {
  turnProcesses: TurnProcessViewEntry[]
  residentEntries: ResidentEntryViewEntry[]
  residentOuters: ResidentOuterViewEntry[]
}
