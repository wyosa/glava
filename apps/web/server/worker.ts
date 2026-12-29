import { writeReason } from './core/errors'
import { findChapters } from './features/chapters/find'
import { findUnlinked, linkBook, linkText, requeueInterrupted, takeJob, updateJob } from './features/chapters/service'
import { transcribe } from './features/chapters/transcribe'

const IDLE = 3000
const AFTER_FAILURE = 30_000
const ATTEMPTS = 3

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

// The background process: it takes one job at a time, since recognition uses the whole processor.
async function work(): Promise<never> {
   for (;;) {
      const job = takeJob()
      if (job === undefined) {
         await linkNext()
         await Bun.sleep(IDLE)
         continue
      }
      try {
         if (job.step === 'transcribe') {
            await transcribe(job)
            updateJob(job.id, { step: 'chapters', progress: 0 })
         }
         // First what needs no model: without an answer from it the rest of the book would wait too.
         await linkBook(job.bookId)
         await findChapters(job)
         updateJob(job.id, { status: 'done', progress: 1, error: null })
      } catch (error) {
         console.error(error)
         const attempts = job.attempts + 1
         updateJob(job.id, {
            status: attempts < ATTEMPTS ? 'queued' : 'failed',
            attempts,
            error: writeReason(error),
         })
         await Bun.sleep(AFTER_FAILURE)
      }
   }
}

requeueInterrupted()
void work()
