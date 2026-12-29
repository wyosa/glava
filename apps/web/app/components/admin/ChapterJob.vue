<script setup lang="ts">
import type { EditorState } from '~/lib/types'
import { IconLoader2, IconSparkles } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppProgress from '~/components/ui/AppProgress.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { reasonText } from '~/lib/errors'
import { t } from '~/lib/i18n'

const { job, isDraft, hasText, start } = defineProps<{
   job: EditorState['job']
   isDraft: boolean
   // Whether the book has an EPUB: chapters are searched for by its text.
   hasText: boolean
   start: () => Promise<unknown>
}>()
const { busy, error, run } = useAction(async () => start())

const isWorking = computed(() => job?.status === 'queued' || job?.status === 'running')
const text = computed(() => {
   if (!hasText && !isWorking.value) {
      return t('chapterJob.needsEpub')
   }
   if (job === undefined) {
      return t('chapterJob.intro')
   }
   const percent = Math.round(job.progress * 100)
   const step = t(job.step === 'transcribe' ? 'chapterJob.transcribing' : 'chapterJob.searching', { percent })
   return {
      queued: job.error === null ? t('chapterJob.queued') : t('chapterJob.willRetry'),
      running: step,
      done: isDraft ? t('chapterJob.done') : t('chapterJob.recognized'),
      failed: t('chapterJob.failed', { reason: reasonText(job.error ?? { code: 'broken' }) }),
   }[job.status]
})
</script>

<template>
   <section class="rounded-2xl bg-surface p-4">
      <div class="flex flex-wrap items-center gap-3">
         <component
            :is="isWorking ? IconLoader2 : IconSparkles"
            class="size-6 text-primary"
            :class="isWorking && 'animate-spin'"
         />
         <p class="min-w-0 flex-1 basis-52 text-sm" role="status">{{ text }}</p>
         <AppButton v-if="!isWorking" variant="soft" :busy="busy" :disabled="!hasText" @click="run()">
            {{
               job === undefined
                  ? t('chapterJob.find')
                  : job.status === 'failed'
                    ? t('chapterJob.continue')
                    : t('chapterJob.findAgain')
            }}
         </AppButton>
      </div>
      <AppProgress v-if="job?.status === 'running'" :value="job.progress" :label="t('chapterJob.progress')" class="mt-3" />
      <AppRefusal :text="error" class="mt-3" />
   </section>
</template>
