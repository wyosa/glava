import type { Status } from '../../../shared/books'
import type { TextPlace, VoicePlace } from '../../../shared/links'
import { isWhole, linkAt, voiceAt } from '../../../shared/links'
import { refusal } from '../../core/errors'
import { linksOf } from '../chapters/service'
import { findPlace, findStatus, keepPosition, listAudio, saveProgress } from './store'

export { findPlace } from './store'

// The end of a book is notes and credits: few people turn every last page.
const FINISHED = 0.99

export function setStatus(userId: string, bookId: string, status: Status | null): void {
   saveProgress(userId, bookId, { status, finishedAt: status === 'done' ? new Date() : null })
}

// Who opens a book reads it, and who gets to its end has read it. A finished book opened again stays finished.
function advance(userId: string, bookId: string, percent: number) {
   if (findStatus(userId, bookId) === 'done') {
      return { percent }
   }
   return percent >= FINISHED
      ? { percent, status: 'done' as const, finishedAt: new Date() }
      : { percent, status: 'reading' as const }
}

export interface TextNews {
   cfi: string
   percent: number
   // An older version of the app does not tell it.
   place?: TextPlace
   // How long ago the person was there: a page turned without a network comes later.
   age: number
}

// isTaken is false when the person has been elsewhere in the book since.
export interface TextAnswer {
   isTaken: boolean
   voice: VoicePlace | null
}

// saveTextPosition moves the voice too, when the recording is linked to the text, and answers where to.
export function saveTextPosition(userId: string, bookId: string, { cfi, percent, place, age }: TextNews): TextAnswer {
   const updatedAt = new Date(Date.now() - age)
   if (age > 0 && updatedAt <= (findPlace(userId, bookId)?.updatedAt ?? 0)) {
      return { isTaken: false, voice: null }
   }
   const voice = place && voiceAt(linksOf(bookId), place)
   saveProgress(userId, bookId, {
      textCfi: cfi,
      textSection: null,
      textAt: null,
      ...(voice && { audioFileId: voice.fileId, audioMs: voice.ms }),
      updatedAt,
      ...advance(userId, bookId, percent),
   })
   return { isTaken: true, voice: voice ?? null }
}

// textOfVoice answers where in the text the voice is and how much of the book is behind. Without links the recording is
// all there is to count by. With them it may turn out to be a part of the book.
function textOfVoice(bookId: string, voice: VoicePlace, heard: number) {
   const links = linksOf(bookId)
   const link = linkAt(links, voice)
   if (link === undefined) {
      return { percent: heard }
   }
   const isOver = heard >= FINISHED && isWhole(links)
   return { textSection: link.section, textAt: link.at, percent: isOver ? heard : link.percent }
}

export function saveAudioPosition(
   userId: string,
   bookId: string,
   { fileId, ms, keep, at }: { fileId: string; ms: number; keep: boolean; at: Date },
): void {
   const audio = listAudio(bookId)
   const index = audio.findIndex(({ id }) => id === fileId)
   if (index === -1) {
      throw refusal(404, 'Этой записи уже нет')
   }
   const length = (part: typeof audio) => part.reduce((sum, { durationMs }) => sum + durationMs, 0)
   const heard = Math.min(1, (length(audio.slice(0, index)) + ms) / Math.max(1, length(audio)))
   const { percent, ...text } = textOfVoice(bookId, { fileId, ms }, heard)

   saveProgress(userId, bookId, {
      audioFileId: fileId,
      audioMs: ms,
      ...text,
      updatedAt: at,
      ...advance(userId, bookId, percent),
   })
   if (keep) {
      keepPosition(userId, bookId, { fileId, ms })
   }
}
