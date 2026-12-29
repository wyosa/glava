import type { Link } from '../../../shared/links'
import type { Chapter, Job } from './store'
import { readEpub } from '../../core/epub'
import { readReason, refusal } from '../../core/errors'
import { needModel } from '../../core/openrouter'
import { bookKey, storage } from '../../core/storage'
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

export { findUnlinked, isJobRunning, listActiveJobs, reportJob, requeueInterrupted, stopJobs, takeJob } from './store'
export type { Job } from './store'

export function readEditor(bookId: string) {
   const drafts = listChapters(bookId, true)
   const job = findLastJob(bookId)
   return {
      chapters: drafts.length > 0 ? drafts : listChapters(bookId, false),
      isDraft: drafts.length > 0,
      job: job && {
         status: job.status,
         step: job.step,
         progress: job.progress,
         error: job.error === null ? null : readReason(job.error),
      },
   }
}

// A job that has failed or was stopped goes on from the same place.
function goOn(job: Job, audio: { id: string }[], texts: { id: string }[]): void {
   // A recording uploaded since has not been listened to yet, and it moves everything found so far.
   const isHeard = audio.every(({ id }) => lastPhrase(id) !== undefined)
   // A text is linked before the search begins, so one without links has come since and was not in it.
   const isSearched = isHeard && texts.every(({ id }) => findLinkMark(id) !== '')
   updateJob(job.id, {
      status: 'queued',
      attempts: 0,
      error: null,
      ...(!isHeard && { step: 'transcribe' }),
      ...(!isSearched && { cursor: 0 }),
   })
}

// After a finished job the search starts over, but the transcript is there already.
export function startJob(bookId: string): void {
   const audio = listFiles(bookId, 'audio')
   if (audio.length === 0) {
      throw refusal(409, 'audioNeeded')
   }
   // By the recording alone the model misses chapters and makes up others.
   const texts = listFiles(bookId, 'epub')
   if (texts.length === 0) {
      throw refusal(409, 'epubNeeded')
   }
   needModel()
   const job = findLastJob(bookId)
   if (job === undefined || job.status === 'done') {
      insertJob(bookId)
   } else if (job.status === 'failed' || job.status === 'stopped') {
      goOn(job, audio, texts)
   }
}

export function saveChapters(bookId: string, chapters: Chapter[], publish: boolean): void {
   const audio = new Set(listFiles(bookId, 'audio').map(({ id }) => id))
   if (!chapters.every(({ fileId }) => audio.has(fileId))) {
      throw refusal(409, 'recordingsReplaced')
   }
   replaceChapters(bookId, chapters, publish)
}

// linkText finds the phrases of the recording in a text of the book, so that reading and listening go on from one place. A
// file that cannot be read has no phrases, and nobody asks about it again.
export async function linkText({ bookId, textId }: { bookId: string; textId: string }): Promise<void> {
   const text = listFiles(bookId, 'epub').find(({ id }) => id === textId)
   if (text !== undefined) {
      const texts = await storage.withFile(
         bookKey(text.path),
         async (path) => (await readEpub(path).catch(() => undefined))?.texts ?? [],
      )
      const phrases = listPhrases(bookId)
      const places = linkPhrases(texts, phrases)
      saveLinks(
         textId,
         phrases.map(({ fileId, n }, i) => ({ fileId, n, place: places[i] })),
      )
   }
}

export async function linkBook(bookId: string): Promise<void> {
   for (const { id: textId } of listFiles(bookId, 'epub')) {
      await linkText({ bookId, textId })
   }
}

const KEPT_TEXTS = 40
const kept = new Map<string, { mark: string; links: Link[] }>()

// linksOf tells where the recording stands in one text of its book. It is asked every few seconds while somebody listens,
// so the links of the last texts stay in memory. The worker writes them in another process: the mark tells whether they are
// still the same.
export function linksOf(textId: string): Link[] {
   const mark = findLinkMark(textId)
   const known = kept.get(textId)
   if (known?.mark === mark) {
      return known.links
   }
   const links = mark === '' ? [] : listLinks(textId)
   kept.delete(textId)
   kept.set(textId, { mark, links })
   for (const old of [...kept.keys()].slice(0, -KEPT_TEXTS)) {
      kept.delete(old)
   }
   return links
}
