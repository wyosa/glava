import type { Job } from './store'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { env } from '../../core/env'
import { refusal } from '../../core/errors'
import { bookKey, storage } from '../../core/storage'
import { listFiles } from '../files/service'
import { soundInput } from '../files/sound'
import { findBookLanguage, insertPhrase, lastPhrase, reportJob } from './store'

const RECOGNIZED = ['ru', 'en', 'uk']

interface Heard {
   start: number
   end: number
   text: string
}

// recognize hears a file from a moment on and tells every phrase at once. It answers whether it has heard all of it.
async function recognize(
   path: string,
   { from, language, signal }: { from: number; language: string; signal: AbortSignal },
   tell: (phrase: Heard) => void,
): Promise<boolean> {
   signal.throwIfAborted()
   const sound = ['-ss', String(from / 1000), ...soundInput(path), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-']
   const ffmpeg = Bun.spawn(['ffmpeg', '-v', 'error', ...sound], { stdout: 'pipe', stderr: 'inherit', signal })
   const asr = Bun.spawn([env.asrCommand, env.asrModels, RECOGNIZED.includes(language) ? language : 'ru'], {
      stdin: ffmpeg.stdout,
      stdout: 'pipe',
      stderr: 'inherit',
      signal,
   })
   try {
      for await (const line of createInterface({ input: Readable.from(asr.stdout) })) {
         tell(JSON.parse(line) as Heard)
      }
      return (await asr.exited) === 0 && (await ffmpeg.exited) === 0
   } finally {
      // Somebody may delete the recording meanwhile: the phrases have no place then, and the two would go on for hours.
      asr.kill()
      ffmpeg.kill()
   }
}

// transcribe listens to every file of the book. Each phrase is kept at once, so after a stop it goes on from the last.
export async function transcribe(job: Job, signal: AbortSignal): Promise<void> {
   const audio = listFiles(job.bookId, 'audio')
   const total = audio.reduce((sum, { durationMs }) => sum + durationMs, 0)
   const language = findBookLanguage(job.bookId) ?? 'ru'
   let heard = 0

   for (const file of audio) {
      const last = lastPhrase(file.id)
      const from = last?.endMs ?? 0
      let n = last?.n ?? -1
      const keep = ({ start, end, text }: Heard) => {
         n += 1
         insertPhrase({ fileId: file.id, n, startMs: from + start, endMs: from + end, text })
         reportJob(job.id, { progress: (heard + from + end) / total })
      }
      const hear = async (path: string) => recognize(path, { from, language, signal }, keep)
      if (!(await storage.withFile(bookKey(file.path), hear))) {
         throw refusal(422, 'speechUnrecognized', { file: file.name })
      }
      heard += file.durationMs
   }
}
