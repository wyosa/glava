import type { Link } from '../../../shared/links'
import type { Chapter } from './store'
import { readEpub } from '../../core/epub'
import { refusal } from '../../core/errors'
import { needModel } from '../../core/openrouter'
import { bookPath } from '../files/disk'
import { listFiles } from '../files/service'
import { linkPhrases } from './link'
import {
   findLastJob,
   findLinkMark,
   insertJob,
   lastPhrase,
   listChapters,
   listLinks,
   listPhrases,
   replaceChapters,
   saveLinks,
   updateJob,
} from './store'

export { findUnlinked, requeueInterrupted, takeJob, updateJob } from './store'

export function readEditor(bookId: string) {
   const drafts = listChapters(bookId, true)
   const job = findLastJob(bookId)
   return {
      chapters: drafts.length > 0 ? drafts : listChapters(bookId, false),
      isDraft: drafts.length > 0,
      job: job && { status: job.status, step: job.step, progress: job.progress, error: job.error },
   }
}

// A failed job goes on from where it stopped. A finished one starts over, but the transcript is there already.
export function startJob(bookId: string): void {
   const audio = listFiles(bookId, 'audio')
   if (audio.length === 0) {
      throw refusal(409, 'Сначала загрузите аудио')
   }
   // By the recording alone the model misses chapters and makes up others.
   if (listFiles(bookId, 'epub').length === 0) {
      throw refusal(409, 'Сначала загрузите EPUB: главы ищутся по его тексту')
   }
   needModel()
   const job = findLastJob(bookId)
   if (job?.status === 'queued' || job?.status === 'running') {
      return
   }
   if (job?.status === 'failed') {
      // A recording uploaded since has not been listened to yet, and it moves everything found so far.
      const isHeard = audio.every(({ id }) => lastPhrase(id) !== undefined)
      const again = isHeard ? {} : { step: 'transcribe' as const, cursor: 0 }
      updateJob(job.id, { status: 'queued', attempts: 0, error: null, ...again })
      return
   }
   insertJob(bookId)
}

export function saveChapters(bookId: string, chapters: Chapter[], publish: boolean): void {
   const audio = new Set(listFiles(bookId, 'audio').map(({ id }) => id))
   if (!chapters.every(({ fileId }) => audio.has(fileId))) {
      throw refusal(409, 'Записи этой книги заменили. Обновите страницу')
   }
   replaceChapters(bookId, chapters, publish)
}

// linkBook finds the phrases of the recording in the text, so that reading and listening go on from one place. A file that
// cannot be read has no phrases, and nobody asks about it again.
export async function linkBook(bookId: string): Promise<void> {
   const [text] = listFiles(bookId, 'epub')
   if (text !== undefined) {
      const texts = (await readEpub(bookPath(text.path)).catch(() => undefined))?.texts ?? []
      const phrases = listPhrases(bookId)
      const places = linkPhrases(texts, phrases)
      saveLinks(
         bookId,
         text.id,
         phrases.map(({ fileId, n }, i) => ({ fileId, n, place: places[i] })),
      )
   }
}

const KEPT_BOOKS = 20
const kept = new Map<string, { mark: string; links: Link[] }>()

// linksOf is asked every few seconds while somebody listens, so the links of the last books stay in memory. The worker
// writes them in another process: the mark tells whether they are still the same.
export function linksOf(bookId: string): Link[] {
   const mark = findLinkMark(bookId)
   const known = kept.get(bookId)
   if (known?.mark === mark) {
      return known.links
   }
   const links = mark === '' ? [] : listLinks(bookId)
   kept.delete(bookId)
   kept.set(bookId, { mark, links })
   for (const old of [...kept.keys()].slice(0, -KEPT_BOOKS)) {
      kept.delete(old)
   }
   return links
}
