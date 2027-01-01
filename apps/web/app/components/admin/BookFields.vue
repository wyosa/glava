<script setup lang="ts">
import type { BookDraft } from '~/lib/bookForm'
import type { ActiveJob } from '~/lib/types'
import { LANGUAGE_CODES } from '#shared/languages'
import AuthorRows from '~/components/admin/AuthorRows.vue'
import NameList from '~/components/admin/NameList.vue'
import NamePicker from '~/components/admin/NamePicker.vue'
import YearField from '~/components/admin/YearField.vue'
import BookJob from '~/components/books/BookJob.vue'
import ImagePicker from '~/components/forms/ImagePicker.vue'
import AppField from '~/components/ui/AppField.vue'
import AppSelect from '~/components/ui/AppSelect.vue'
import AppTextArea from '~/components/ui/AppTextArea.vue'
import { useAuthors, useGenres } from '~/composables/useBooks'
import { useSeries } from '~/composables/useCatalogAdmin'
import { t } from '~/lib/i18n'

defineProps<{ job: ActiveJob | undefined }>()
// The cover is on its way, and a form saved now would lose it.
defineEmits<{ upload: [isGoing: boolean] }>()
const draft = defineModel<BookDraft>({ required: true })
const { data: genres } = useGenres()
const { data: authors } = useAuthors()
const { data: series } = useSeries()
const seriesId = useId()

// An empty field means «unknown», and the form keeps null for it.
const age = computed({
   get: () => String(draft.value.age ?? ''),
   set: (text) => {
      draft.value.age = text === '' ? null : Number(text)
   },
})
const seriesName = computed({
   get: () => draft.value.series ?? '',
   set: (name) => {
      draft.value.series = name.trim() === '' ? null : name
      if (draft.value.series === null) {
         draft.value.seriesNumber = null
      }
   },
})
const seriesNumber = computed({
   get: () => String(draft.value.seriesNumber ?? ''),
   set: (text) => {
      draft.value.seriesNumber = text === '' ? null : Number(text)
   },
})
const NO_LANGUAGE = 'none'
const languages = computed(() => [
   { value: NO_LANGUAGE, label: t('bookForm.noLanguage') },
   ...LANGUAGE_CODES.map((value) => ({ value, label: t(`languages.${value}`) })),
])
const language = computed({
   get: () => draft.value.language ?? NO_LANGUAGE,
   set: (value) => {
      draft.value.language = LANGUAGE_CODES.find((code) => code === value) ?? null
   },
})
</script>

<template>
   <div class="grid grid-cols-1 gap-6 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <ImagePicker
         v-model="draft.cover"
         :label="t('bookForm.cover')"
         :max-side="1200"
         :class="draft.cover ? 'mx-auto w-44 rounded-sm' : 'mx-auto aspect-2/3 w-44 rounded-sm'"
         @upload="$emit('upload', $event)"
      >
         <BookJob :job="job" />
      </ImagePicker>
      <div class="space-y-4">
         <AppField v-model="draft.title" :label="t('words.title')" required maxlength="200" />
         <AuthorRows v-model="draft.authors" :known="authors ?? []" />
         <NameList v-model="draft.genres" :label="t('words.genres')" :known="genres ?? []" :new-note="t('bookForm.newGenre')" />
         <div class="grid grid-cols-[minmax(0,1fr)_7rem] items-end gap-3">
            <div class="min-w-0">
               <label :for="seriesId" class="mb-1.5 block text-sm font-medium text-muted">{{ t('words.series') }}</label>
               <NamePicker
                  :id="seriesId"
                  v-model="seriesName"
                  :known="series ?? []"
                  :new-note="t('bookForm.newSeries')"
                  :placeholder="t('bookForm.findOrAdd')"
               />
            </div>
            <AppField
               v-model="seriesNumber"
               :label="t('bookForm.seriesNumber')"
               type="number"
               inputmode="decimal"
               min="0"
               max="999"
               step="any"
               :disabled="draft.series === null"
            />
         </div>
         <AppTextArea v-model="draft.description" :label="t('bookForm.description')" maxlength="20000" />
         <div class="grid grid-cols-1 items-end gap-x-3 gap-y-4 sm:grid-cols-2">
            <YearField v-model:year="draft.year" v-model:century="draft.century" :label="t('book.year')" />
            <AppField v-model="age" :label="t('bookForm.age')" type="number" inputmode="numeric" min="0" max="18" />
         </div>
         <div>
            <span class="mb-1.5 block text-sm font-medium text-muted">{{ t('words.language') }}</span>
            <AppSelect v-model="language" :label="t('words.language')" :options="languages" />
         </div>
      </div>
   </div>
</template>
