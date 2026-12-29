import type { Section } from '../../core/epub'
import type { Phrase } from './match'
import type { Chapter, Job } from './store'
import { readEpub } from '../../core/epub'
import { bookPath } from '../files/disk'
import { listFiles } from '../files/service'
import { checkMatches, searchByMeaning } from './guess'
import { matchChapters, withAnnouncement } from './match'
import { deleteDrafts, describeBook, insertChapter, listChapters, listPhrases, replaceChapters, updateJob } from './store'

// Five hours of speech or so: more in one question, and the model begins to miss chapters.
const PART = 5000
// What is left after the text of the book is over is most likely the credits, not chapters.
const REST = 300
// Two finds this close are one chapter.
const SAME_CHAPTER = 20_000

function toChapter(phrases: Phrase[], { phrase, title }: { phrase: number; title: string }): Chapter[] {
   const first = phrases[phrase]
   return first === undefined ? [] : [{ fileId: first.fileId, startMs: first.startMs, title }]
}

// findByText compares the recording with the text of the book, which costs nothing, and asks the model only where that is
// not certain. It answers with the first phrase the text says nothing about.
async function findByText(bookId: string, contents: Section[], phrases: Phrase[]): Promise<number> {
   const { matches, next } = matchChapters(contents, phrases)
   // One chapter in a whole recording means that the contents of the file are of no use.
   if (matches.length < 2) {
      return 0
   }
   const unsure = matches.filter(({ isSure }) => !isSure)
   const checked = unsure.length === 0 ? [] : await checkMatches(unsure, phrases)
   const found = [...matches.filter(({ isSure }) => isSure), ...checked]
      .map(({ title, phrase }) => ({ title, phrase: withAnnouncement(phrases, phrase) }))
      .sort((a, b) => a.phrase - b.phrase)
   replaceChapters(
      bookId,
      found.flatMap((chapter) => toChapter(phrases, chapter)),
      false,
   )
   return next
}

// findChapters keeps what it finds as drafts. The model names a phrase, and the time comes from the transcript: a model
// makes up times.
export async function findChapters(job: Job): Promise<void> {
   const { bookId } = job
   const phrases = listPhrases(bookId)
   const [text] = listFiles(bookId, 'epub')
   // It was there when the job was started, but recognition takes long enough to delete it.
   if (text === undefined) {
      throw new Error('У книги больше нет EPUB')
   }
   // The reader opens files this cannot read, so a broken text is the same as one without contents.
   const contents = (await readEpub(bookPath(text.path)).catch(() => undefined))?.contents ?? []
   let next = job.cursor
   if (next === 0) {
      deleteDrafts(bookId)
      next = await findByText(bookId, contents, phrases)
      updateJob(job.id, { cursor: next, progress: next / Math.max(1, phrases.length) })
   }

   const isLast = (end: number) => phrases.length - end < REST
   while (next < phrases.length && (next === 0 || !isLast(next))) {
      const end = isLast(next + PART) ? phrases.length : next + PART
      const recording = { book: describeBook(bookId), files: listFiles(bookId, 'audio'), contents, phrases }
      const known = listChapters(bookId, true)
      const found = await searchByMeaning(
         recording,
         next,
         end,
         known.map(({ title }) => title),
      )
      for (const chapter of found.flatMap((one) => toChapter(phrases, one))) {
         const isKnown = known.some(
            ({ fileId, startMs }) => fileId === chapter.fileId && Math.abs(startMs - chapter.startMs) < SAME_CHAPTER,
         )
         if (!isKnown) {
            insertChapter(chapter, true)
            known.push(chapter)
         }
      }
      next = end
      updateJob(job.id, { cursor: next, progress: next / phrases.length })
   }
}
