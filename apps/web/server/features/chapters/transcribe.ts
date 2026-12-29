import type { Job } from './store'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { env } from '../../core/env'
import { refusal } from '../../core/errors'
import { listFiles } from '../files/service'
import { soundInput } from '../files/sound'
import { findBookLanguage, insertPhrase, lastPhrase, updateJob } from './store'

const RECOGNIZED = ['ru', 'en', 'uk']

// transcribe listens to every file of the book. Each phrase is kept at once, so after a stop it goes on from the last.
export async function transcribe(job: Job): Promise<void> {
   const audio = listFiles(job.bookId, 'audio')
   const total = audio.reduce((sum, { durationMs }) => sum + durationMs, 0)
   const language = findBookLanguage(job.bookId) ?? 'ru'
   let heard = 0

   for (const file of audio) {
      const last = lastPhrase(file.id)
      const from = last?.endMs ?? 0
      let n = last?.n ?? -1

      const sound = ['-ss', String(from / 1000), ...soundInput(file.path), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-']
      const ffmpeg = Bun.spawn(['ffmpeg', '-v', 'error', ...sound], { stdout: 'pipe', stderr: 'inherit' })
      const asr = Bun.spawn([env.asrCommand, env.asrModels, RECOGNIZED.includes(language) ? language : 'ru'], {
         stdin: ffmpeg.stdout,
         stdout: 'pipe',
         stderr: 'inherit',
      })
      try {
         for await (const line of createInterface({ input: Readable.from(asr.stdout) })) {
            const { start, end, text } = JSON.parse(line) as { start: number; end: number; text: string }
            n += 1
            insertPhrase({ fileId: file.id, n, startMs: from + start, endMs: from + end, text })
            updateJob(job.id, { progress: (heard + from + end) / total })
         }
         if ((await asr.exited) !== 0 || (await ffmpeg.exited) !== 0) {
            throw refusal(422, 'speechUnrecognized', { file: file.name })
         }
      } finally {
         // Somebody may delete the recording meanwhile: the phrases have no place then, and the two would go on for hours.
         asr.kill()
         ffmpeg.kill()
      }
      heard += file.durationMs
   }
}
