<script setup lang="ts">
import type { Book } from '~/lib/types'
import { IconPlus } from '@tabler/icons-vue'
import ChapterJob from '~/components/admin/ChapterJob.vue'
import ChapterRow from '~/components/admin/ChapterRow.vue'
import ChapterTimeline from '~/components/admin/ChapterTimeline.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppCount from '~/components/ui/AppCount.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import AppSaveButton from '~/components/ui/AppSaveButton.vue'
import { useAction } from '~/composables/useAction'
import { useChapterEditor } from '~/composables/useChapterEditor'
import { usePlayer } from '~/composables/usePlayer'
import { clock } from '~/lib/format'
import { t } from '~/lib/i18n'
import { sum } from '~/lib/numbers'
import { idsOf, soundOf } from '~/lib/timeline'

const { book } = defineProps<{ book: Book }>()
const player = usePlayer()
const editor = useChapterEditor(() => book)
const { state, error: loadError, chapters, isChanged } = editor

const hasText = computed(() => book.files.some(({ type }) => type === 'epub'))
const recording = computed(() => idsOf(soundOf(book)))
const duration = computed(() => sum(soundOf(book).map(({ durationMs }) => durationMs)))
const isOpen = computed(() => player.book?.id === book.id && player.isWork)
const position = computed(() => (isOpen.value ? player.position : 0))
const selected = ref<number>()

// Which of the two buttons has just done its work.
const done = ref<'draft' | 'published'>()
const { busy: drafts, error: draftError, run: saveDraft } = useAction(async () => save(false))
const { busy: publishes, error: publishError, run: publish } = useAction(async () => save(true))
async function save(isPublic: boolean): Promise<void> {
   await editor.save(isPublic)
   done.value = isPublic ? 'published' : 'draft'
}
watch(isChanged, () => {
   done.value = undefined
})

function play(time: number, key?: number): void {
   selected.value = key
   player.open(book, time, true)
}
function silence(): void {
   if (isOpen.value) {
      player.close()
   }
}
// The player counts its time by the files it was opened with.
watch(recording, silence)
onBeforeUnmount(silence)
</script>

<template>
   <AppLoading v-if="!state" :error="loadError" @retry="editor.refetch()" />
   <div v-else class="space-y-5">
      <ChapterJob
         :job="state.job"
         :is-draft="state.isDraft"
         :has-text="hasText"
         :start="editor.startJob"
         :stop="editor.stopJob"
      />
      <ChapterTimeline
         :key="recording"
         :chapters="chapters"
         :position="position"
         :duration="duration"
         :selected="selected"
         @seek="play"
         @select="selected = $event"
         @shift="(key, time) => editor.change(key, { time })"
      />
      <div class="flex flex-wrap items-center gap-3">
         <h3 class="text-lg font-bold">{{ t('words.chapters') }} <AppCount :n="chapters.length" /></h3>
         <span v-if="state.isDraft && !isChanged" class="rounded-lg bg-accent-soft px-2 py-1 text-xs font-semibold text-accent">{{
            t('chapterEditor.draft')
         }}</span>
         <AppButton variant="soft" class="ml-auto" @click="editor.add(position)"
            ><IconPlus />{{ t('chapterEditor.addAt', { time: clock(position) }) }}</AppButton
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
         {{ t(hasText ? 'chapterEditor.emptyWithText' : 'chapterEditor.empty') }}
      </p>
      <AppRefusal :text="draftError || publishError" />
      <div class="flex flex-wrap items-center justify-end gap-3">
         <AppButton v-if="isChanged" variant="plain" @click="editor.load()">{{ t('chapterEditor.undo') }}</AppButton>
         <AppSaveButton
            variant="soft"
            class="max-sm:flex-1"
            :busy="drafts"
            :saved="done === 'draft'"
            :disabled="!isChanged"
            :label="t('chapterEditor.saveDraft')"
            :saved-label="t('chapterEditor.draftSaved')"
            @click="saveDraft()"
         />
         <AppSaveButton
            class="max-sm:flex-1"
            :busy="publishes"
            :saved="done === 'published' && !state.isDraft"
            :disabled="!isChanged && !state.isDraft"
            :label="
               !isChanged && !state.isDraft && chapters.length > 0 ? t('chapterEditor.published') : t('chapterEditor.publish')
            "
            :saved-label="t('chapterEditor.published')"
            @click="publish()"
         />
      </div>
   </div>
</template>
