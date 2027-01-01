import type { Status } from '../../../shared/books'
import type { Link, TextPlace, VoicePlace } from '../../../shared/links'
import { isInside, isWhole, linkAt, voiceAt } from '../../../shared/links'
import { refusal } from '../../core/errors'
import { linksOf } from '../chapters/service'
import { firstText, listFiles } from '../files/service'
import { findPlace, findProgress, findStatus, keepPosition, listPages, savePage, saveProgress, saveTexts } from './store'

export { findPlace, findTurnedBook } from './store'

// The end of a book is notes and credits: few people turn every last page.
const FINISHED = 0.99

export function setStatus(userId: string, bookId: string, status: Status | null): void {
   saveProgress(userId, bookId, { status, finishedAt: status === 'done' ? new Date() : null })
}

// Who opens a book reads it, and who gets to its end has read it. A finished book opened again stays finished. A dropped one
// is read again once the person goes on with it: the last word of a sound that stops is not that.
function advance(userId: string, bookId: string, percent: number, goesOn = true) {
   const status = findStatus(userId, bookId)
   if (status === 'done' || (status === 'dropped' && !goesOn)) {
      return { percent }
   }
   return percent >= FINISHED
      ? { percent, status: 'done' as const, finishedAt: new Date() }
      : { percent, status: 'reading' as const }
}

// textOf checks that the book still has the text an app names. An older version of the app does not name any.
function textOf(bookId: string, textId: string | undefined): string {
   const id = textId ?? firstText(bookId)
   if (id === undefined || !listFiles(bookId, 'epub').some((text) => text.id === id)) {
      throw refusal(404, 'textGone')
   }
   return id
}

// chooseText makes a text open without a question; without one the app asks again.
export function chooseText(userId: string, bookId: string, textId: string | null): void {
   saveTexts(userId, bookId, { chosenTextId: textId === null ? null : textOf(bookId, textId) })
}

// openText marks the text the person reads, and the book is as far as this text is: the page it opens at is known already
// and is not saved anew. While the voice leads, no page of it is saved at all.
export function openText(userId: string, bookId: string, textId: string): void {
   const lastTextId = textOf(bookId, textId)
   const percent = readProgress(userId, bookId)?.texts.find(({ fileId }) => fileId === lastTextId)?.percent
   saveTexts(userId, bookId, { lastTextId, percent })
}

const linksOfTexts = (bookId: string) => listFiles(bookId, 'epub').map(({ id }) => ({ id, links: linksOf(id) }))

interface TextNow {
   fileId: string
   // The last page, and the place the voice has come to since. One of the two is always there.
   cfi: string | null
   section: number | null
   at: number | null
   percent: number
   updatedAt: Date
}

// readProgress tells where the person is in the recording and in every text of the book. The recording joins the texts:
// who reads one translation or listens finds the same place in another one.
export function readProgress(userId: string, bookId: string) {
   const progress = findProgress(userId, bookId)
   if (progress === undefined) {
      return null
   }
   const { status, percent, updatedAt, chosenTextId, lastTextId, audioFileId, audioMs } = progress
   const audioAt = progress.audioAt ?? updatedAt
   const voice = audioFileId === null ? undefined : { fileId: audioFileId, ms: audioMs ?? 0 }
   const pages = listPages(userId, bookId)
   const linked = linksOfTexts(bookId)
   // What sounds in the second volume is no place in the first one.
   const isOfOneText = voice !== undefined && linked.some(({ links }) => isInside(links, voice))
   const texts = linked.flatMap(({ id: fileId, links }): TextNow[] => {
      const page = pages.find((one) => one.fileId === fileId)
      const isHeard = voice !== undefined && (!isOfOneText || isInside(links, voice)) && audioAt > (page?.updatedAt ?? 0)
      const link = isHeard ? linkAt(links, voice) : undefined
      if (link !== undefined) {
         const { section, at } = link
         return [{ fileId, cfi: page?.cfi ?? null, section, at, percent: link.percent, updatedAt: audioAt }]
      }
      return page === undefined ? [] : [{ ...page, section: null, at: null }]
   })
   // An older version of the app knows of one text, the first.
   const {
      cfi: textCfi = null,
      section: textSection = null,
      at: textAt = null,
   } = texts.find(({ fileId }) => fileId === linked[0]?.id) ?? {}
   const old = { textCfi, textSection, textAt }
   return { status, percent, updatedAt, chosenTextId, lastTextId, audioFileId, audioMs, texts, ...old }
}

export interface TextNews {
   textId?: string
   cfi: string
   percent: number
   // An older version of the app does not tell it.
   place?: TextPlace
   // How long ago the person was there: a page turned without a network comes later.
   age: number
}

// isTaken is false when the person has been elsewhere in the book since.
export type TextAnswer = { isTaken: false } | { isTaken: true; voice: VoicePlace | null; updatedAt: Date }

// linksToRead are those of the text the news is about.
export const linksToRead = (bookId: string, { textId }: TextNews): Link[] => linksOf(textOf(bookId, textId))

// saveTextPosition moves the voice too, when the recording is linked to the text, and answers where to.
export function saveTextPosition(userId: string, bookId: string, news: TextNews): TextAnswer {
   const { cfi, percent, place, age } = news
   const fileId = textOf(bookId, news.textId)
   const updatedAt = new Date(Date.now() - age)
   const isLate = (known: { updatedAt: Date } | undefined) => age > 0 && updatedAt <= (known?.updatedAt ?? 0)
   if (isLate(listPages(userId, bookId).find((page) => page.fileId === fileId))) {
      return { isTaken: false }
   }
   savePage({ userId, fileId, cfi, percent, updatedAt })
   // It is the last page of this text all the same, though the person has read another one or listened since.
   if (isLate(findPlace(userId, bookId))) {
      return { isTaken: false }
   }
   const voice = place && voiceAt(linksOf(fileId), place)
   saveProgress(userId, bookId, {
      ...(voice && { audioFileId: voice.fileId, audioMs: voice.ms, audioAt: updatedAt }),
      lastTextId: fileId,
      updatedAt,
      ...advance(userId, bookId, percent),
   })
   return { isTaken: true, voice: voice ?? null, updatedAt }
}

// percentOfVoice answers how much of the book is behind. Without links the recording is all there is to count by. With them
// it may turn out to be a part of the book.
function percentOfVoice(userId: string, bookId: string, voice: VoicePlace, heard: number): number {
   const last = findProgress(userId, bookId)?.lastTextId
   const texts = linksOfTexts(bookId).sort((a, b) => Number(b.id === last) - Number(a.id === last))
   const { links = [] } = texts.find((text) => isInside(text.links, voice)) ?? texts.find((text) => text.links.length > 0) ?? {}
   const link = linkAt(links, voice)
   const isOver = heard >= FINISHED && isWhole(links)
   return link === undefined || isOver ? heard : link.percent
}

export const hasRecording = (bookId: string, fileId: string): boolean =>
   listFiles(bookId, 'audio').some(({ id }) => id === fileId)

export function saveAudioPosition(
   userId: string,
   bookId: string,
   { fileId, ms, keep, isPlaying, at }: { fileId: string; ms: number; keep: boolean; isPlaying: boolean; at: Date },
): void {
   const audio = listFiles(bookId, 'audio')
   const index = audio.findIndex(({ id }) => id === fileId)
   if (index === -1) {
      throw refusal(404, 'recordingGone')
   }
   const length = (part: typeof audio) => part.reduce((sum, { durationMs }) => sum + durationMs, 0)
   const heard = Math.min(1, (length(audio.slice(0, index)) + ms) / Math.max(1, length(audio)))
   const percent = percentOfVoice(userId, bookId, { fileId, ms }, heard)

   saveProgress(userId, bookId, {
      audioFileId: fileId,
      audioMs: ms,
      audioAt: at,
      updatedAt: at,
      ...advance(userId, bookId, percent, isPlaying),
   })
   if (keep) {
      keepPosition(userId, bookId, { fileId, ms })
   }
}
