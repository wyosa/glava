import type { ActiveJob } from '~/lib/types'
import { t } from '~/lib/i18n'

// jobText tells what the worker does with a recording at this moment.
export function jobText({ status, step, progress }: Pick<ActiveJob, 'status' | 'step' | 'progress'>): string {
   if (status === 'queued') {
      return t('chapterJob.queued')
   }
   return t(step === 'transcribe' ? 'chapterJob.transcribing' : 'chapterJob.searching', { percent: Math.round(progress * 100) })
}
