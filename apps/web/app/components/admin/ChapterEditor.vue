<script setup lang="ts">
import type { Book } from '~/lib/types'
import { IconPlus } from '@tabler/icons-vue'
import ChapterJob from '~/components/admin/ChapterJob.vue'
import ChapterRow from '~/components/admin/ChapterRow.vue'
import ChapterTimeline from '~/components/admin/ChapterTimeline.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useChapterEditor } from '~/composables/useChapterEditor'
import { usePlayer } from '~/composables/usePlayer'
import { clock } from '~/lib/format'

const { book } = defineProps<{ book: Book }>()
const player = usePlayer()
const editor = useChapterEditor(book)
const { state, error: loadError, chapters, isChanged } = editor

const hasText = computed(() => book.files.some(({ type }) => type === 'epub'))
const duration = book.files.reduce((sum, { durationMs }) => sum + durationMs, 0)
const isOpen = computed(() => player.book?.id === book.id && player.isWork)
const position = computed(() => (isOpen.value ? player.position : 0))
const selected = ref<number>()

const { busy: drafts, error: draftError, run: saveDraft } = useAction(async () => editor.save(false))
const { busy: publishes, error: publishError, run: publish } = useAction(async () => editor.save(true))

function play(time: number, key?: number): void {
   selected.value = key
   player.open(book, time, true)
}
onBeforeUnmount(() => {
   if (isOpen.value) {
      player.close()
   }
})
</script>

<template>
   <AppLoading v-if="!state" :error="loadError" @retry="editor.refetch()" />
   <div v-else class="space-y-5">
      <ChapterJob :job="state.job" :is-draft="state.isDraft" :has-text="hasText" :start="editor.startJob" />
      <ChapterTimeline
         :chapters="chapters"
         :position="position"
         :duration="duration"
         :selected="selected"
         @seek="play"
         @select="selected = $event"
         @shift="(key, time) => editor.change(key, { time })"
      />
      <div class="flex flex-wrap items-center gap-3">
         <h2 class="text-xl font-bold">
            Главы <span class="font-medium text-muted">{{ chapters.length }}</span>
         </h2>
         <span v-if="state.isDraft && !isChanged" class="rounded-lg bg-accent-soft px-2 py-1 text-xs font-semibold text-accent"
            >Черновик</span
         >
         <AppButton variant="soft" class="ml-auto" @click="editor.add(position)"
            ><IconPlus />Глава на {{ clock(position) }}</AppButton
         >
      </div>
      <ol v-if="chapters.length > 0" class="divide-y divide-line overflow-hidden rounded-2xl border border-line">
         <ChapterRow
            v-for="chapter in chapters"
            :key="chapter.key"
            :chapter="chapter"
            :selected="chapter.key === selected"
            @change="editor.change(chapter.key, $event)"
            @remove="editor.remove(chapter.key)"
            @play="play(chapter.time, chapter.key)"
         />
      </ol>
      <p v-else class="text-muted">
         Глав пока нет. {{ hasText ? 'Найдите их с ИИ или поставьте сами' : 'Поставьте их сами' }}: включите запись и добавьте
         главу в нужном месте
      </p>
      <AppRefusal :text="draftError || publishError" />
      <div class="flex flex-wrap items-center gap-3">
         <AppButton class="max-sm:flex-1" :busy="publishes" :disabled="!isChanged && !state.isDraft" @click="publish()">
            {{ !isChanged && !state.isDraft && chapters.length > 0 ? 'Опубликовано' : 'Опубликовать' }}
         </AppButton>
         <AppButton variant="soft" class="max-sm:flex-1" :busy="drafts" :disabled="!isChanged" @click="saveDraft()"
            >Сохранить черновик</AppButton
         >
         <AppButton v-if="isChanged" variant="plain" @click="editor.load()">Отменить правки</AppButton>
      </div>
   </div>
</template>
