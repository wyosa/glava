import type { Job } from './features/chapters/service'
import { writeReason } from './core/errors'
import { findChapters } from './features/chapters/find'
import {
   findUnlinked,
   isJobRunning,
   linkBook,
   linkText,
   reportJob,
   requeueInterrupted,
   takeJob,
} from './features/chapters/service'
import { transcribe } from './features/chapters/transcribe'

const IDLE = 3000
const AFTER_FAILURE = 30_000
const ATTEMPTS = 3
// How soon a press of «Stop» is noticed.
const LOOK_EVERY = 1000

// A book may get another EPUB long after its audio was recognized: its phrases are then looked for anew. Somebody may
// delete either of them meanwhile, and that is no reason to stop.
async function linkNext(): Promise<void> {
   try {
      const unlinked = findUnlinked()
      if (unlinked !== undefined) {
         await linkText(unlinked)
      }
   } catch (error) {
      console.error(error)
   }
}

async function run(job: Job, signal: AbortSignal): Promise<void> {
   if (job.step === 'transcribe') {
      await transcribe(job, signal)
      reportJob(job.id, { step: 'chapters', progress: 0 })
   }
   // First what needs no model: without an answer from it the rest of the book would wait too.
   await linkBook(job.bookId)
   await findChapters(job, signal)
   reportJob(job.id, { status: 'done', progress: 1, error: null })
}

// The background process: it takes one job at a time, since recognition uses the whole processor.
async function work(): Promise<never> {
   for (;;) {
      const job = takeJob()
      if (job === undefined) {
         await linkNext()
         await Bun.sleep(IDLE)
         continue
      }
      // The button is pressed in another process, so the word of it comes through the database.
      const stop = new AbortController()
      const look = setInterval(() => {
         if (!isJobRunning(job.id)) {
            stop.abort()
         }
      }, LOOK_EVERY)
      try {
         await run(job, stop.signal)
      } catch (error) {
         // A job that was stopped, or whose book is gone, has not failed.
         if (!isJobRunning(job.id)) {
            continue
         }
         console.error(error)
         const attempts = job.attempts + 1
         reportJob(job.id, {
            status: attempts < ATTEMPTS ? 'queued' : 'failed',
            attempts,
            error: writeReason(error),
         })
         await Bun.sleep(AFTER_FAILURE)
      } finally {
         clearInterval(look)
      }
   }
}

requeueInterrupted()
void work()
