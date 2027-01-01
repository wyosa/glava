import type { Reason } from './refusals'

export const RECAP_LENGTHS = ['short', 'long'] as const
export type RecapLength = (typeof RECAP_LENGTHS)[number]

// How much a person may send along: the words they have selected, and what was asked before.
export const LONGEST_QUOTE = 3000
export const LONGEST_QUESTION = 1000
export const MOST_TURNS = 6

// An answer comes in pieces. The last message tells that it is whole, or why it is not: a line that was cut looks the same
// as one that has ended.
export type Said = { type: 'text'; text: string } | { type: 'end' } | { type: 'refusal'; reason: Reason }
