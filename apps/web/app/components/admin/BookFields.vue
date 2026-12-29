<script setup lang="ts">
import type { BookDraft } from '~/lib/bookForm'
import { LANGUAGE_CODES, LANGUAGES } from '#shared/languages'
import AuthorRows from '~/components/admin/AuthorRows.vue'
import NameList from '~/components/admin/NameList.vue'
import NamePicker from '~/components/admin/NamePicker.vue'
import ImagePicker from '~/components/forms/ImagePicker.vue'
import AppField from '~/components/ui/AppField.vue'
import AppSelect from '~/components/ui/AppSelect.vue'
import AppTextArea from '~/components/ui/AppTextArea.vue'
import { useAuthors, useGenres } from '~/composables/useBooks'
import { useSeries } from '~/composables/useCatalogAdmin'

const draft = defineModel<BookDraft>({ required: true })
const { data: genres } = useGenres()
const { data: authors } = useAuthors()
const { data: series } = useSeries()
const seriesId = useId()

// An empty field means «unknown», and the form keeps null for it.
const numbers = (['year', 'age'] as const).map((field) => ({
   field,
   label: { year: 'Год', age: 'Ограничение по возрасту' }[field],
   max: { year: 3000, age: 18 }[field],
   value: computed({
      get: () => String(draft.value[field] ?? ''),
      set: (text) => {
         draft.value[field] = text === '' ? null : Number(text)
      },
   }),
}))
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
const languages = [
   { value: NO_LANGUAGE, label: 'Язык не указан' },
   ...LANGUAGE_CODES.map((value) => ({ value, label: LANGUAGES[value] })),
]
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
         label="Обложка"
         :max-side="1200"
         :class="draft.cover ? 'mx-auto w-44 rounded-sm' : 'mx-auto aspect-2/3 w-44 rounded-sm'"
      />
      <div class="space-y-4">
         <AppField v-model="draft.title" label="Название" required maxlength="200" />
         <AuthorRows v-model="draft.authors" :known="authors ?? []" />
         <NameList v-model="draft.genres" label="Жанры" :known="genres ?? []" new-note="Новый жанр" />
         <div class="grid grid-cols-[minmax(0,1fr)_7rem] items-end gap-3">
            <div class="min-w-0">
               <label :for="seriesId" class="mb-1.5 block text-sm font-medium text-muted">Серия</label>
               <NamePicker
                  :id="seriesId"
                  v-model="seriesName"
                  :known="series ?? []"
                  new-note="Новая серия"
                  placeholder="Найти или добавить"
               />
            </div>
            <AppField
               v-model="seriesNumber"
               label="Номер в ней"
               type="number"
               inputmode="decimal"
               min="0"
               max="999"
               step="any"
               :disabled="draft.series === null"
            />
         </div>
         <AppTextArea v-model="draft.description" label="Описание" maxlength="20000" />
         <div class="grid grid-cols-2 items-end gap-3">
            <AppField
               v-for="number in numbers"
               :key="number.field"
               v-model="number.value.value"
               :label="number.label"
               type="number"
               inputmode="numeric"
               min="0"
               :max="number.max"
            />
         </div>
         <AppSelect v-model="language" label="Язык" :options="languages" />
      </div>
   </div>
</template>
