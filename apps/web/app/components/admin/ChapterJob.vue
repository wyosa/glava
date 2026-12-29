<script setup lang="ts">
import type { EditorState } from '~/lib/types'
import { IconLoader2, IconSparkles } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppProgress from '~/components/ui/AppProgress.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'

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
      return 'Чтобы ИИ нашёл главы, загрузите EPUB этой книги. Издание и перевод могут быть другими'
   }
   if (job === undefined) {
      return 'ИИ послушает запись и предложит главы, а читать и слушать станет можно с одного места. Длинная книга занимает от получаса, страницу можно закрыть'
   }
   const percent = `${Math.round(job.progress * 100)}%`
   const step = job.step === 'transcribe' ? `Распознаём речь, ${percent}` : `Ищем главы, ${percent}`
   return {
      queued: job.error === null ? 'Задача в очереди' : 'Не получилось, скоро попробуем ещё раз',
      running: step,
      done: isDraft ? 'Готово. Проверьте главы и опубликуйте' : 'Запись распознана: повторный поиск пройдёт быстро',
      failed: `Не получилось: ${job.error ?? ''}. Можно продолжить с места остановки`,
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
            {{ job === undefined ? 'Найти главы' : job.status === 'failed' ? 'Продолжить' : 'Найти заново' }}
         </AppButton>
      </div>
      <AppProgress v-if="job?.status === 'running'" :value="job.progress" label="Ищем главы" class="mt-3" />
      <AppRefusal :text="error" class="mt-3" />
   </section>
</template>
