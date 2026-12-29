<script setup lang="ts">
import { IconExternalLink, IconListNumbers, IconSparkles, IconTrash } from '@tabler/icons-vue'
import BookFields from '~/components/admin/BookFields.vue'
import BookFiles from '~/components/admin/BookFiles.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppConfirm from '~/components/ui/AppConfirm.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useBook } from '~/composables/useBooks'
import { useBookEditing } from '~/composables/useCatalogAdmin'
import { draftOf, withSuggestion } from '~/lib/bookForm'

const route = useRoute('admin-books-id')
const { id } = route.params
const { data: book, error: loadError, refetch } = useBook(id)
const { save, remove, suggest } = useBookEditing()
useHead({ title: () => book.value?.title })

// The form is filled once: a file that finishes uploading refreshes the book and must not wipe what is typed.
const draft = ref(book.value && draftOf(book.value))
watch(book, (loaded) => {
   draft.value ??= loaded && draftOf(loaded)
})
const hasAudio = computed(() => book.value?.files.some(({ type }) => type === 'audio'))
const note = ref('')

const {
   busy,
   error,
   run: submit,
} = useAction(async () => {
   if (draft.value !== undefined) {
      await save({ id, form: draft.value })
      note.value = 'Сохранено'
   }
})
const {
   busy: thinks,
   error: suggestError,
   run: fill,
} = useAction(async () => {
   const suggestion = await suggest(id)
   if (draft.value !== undefined) {
      draft.value = withSuggestion(draft.value, suggestion)
      await nextTick()
      note.value = 'Проверьте, что предложил ИИ, и сохраните'
   }
})
const { error: removeError, run: removeBook } = useAction(async () => {
   await remove(id)
   await navigateTo({ name: 'admin-books' })
})
watch(
   draft,
   () => {
      note.value = ''
   },
   { deep: true },
)
</script>

<template>
   <AppLoading v-if="!book || !draft" :error="loadError" @retry="refetch()" />
   <div v-else class="grid grid-cols-1 items-start gap-10 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:gap-y-6">
      <header class="flex flex-wrap items-center gap-2 xl:col-span-full">
         <h1 class="mr-auto text-2xl font-bold wrap-anywhere">{{ book.title }}</h1>
         <AppButton v-if="hasAudio" as-child variant="soft">
            <NuxtLink :to="{ name: 'admin-books-id-chapters', params: { id } }"><IconListNumbers />Главы аудио</NuxtLink>
         </AppButton>
         <AppButton as-child variant="soft">
            <NuxtLink :to="{ name: 'books-id', params: { id } }"><IconExternalLink />Открыть</NuxtLink>
         </AppButton>
      </header>

      <!-- In one column the files go first: a new book starts with them, and the form is long. -->
      <form class="space-y-6 max-xl:order-last" @submit.prevent="submit()">
         <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-xl leading-10 font-bold">Карточка</h2>
            <AppButton v-if="book.files.length > 0" type="button" variant="soft" :busy="thinks" @click="fill()">
               <IconSparkles v-if="!thinks" />Заполнить с ИИ
            </AppButton>
         </div>
         <AppRefusal :text="suggestError" />
         <BookFields v-model="draft" />
         <AppRefusal :text="error || removeError" />
         <div class="flex flex-wrap items-center gap-3">
            <AppButton :busy="busy" class="max-sm:flex-1">Сохранить</AppButton>
            <AppConfirm
               title="Удалить книгу?"
               text="Удалятся файлы, главы и оценки всех читателей. Вернуть их будет нельзя"
               action="Удалить"
               @confirm="removeBook()"
            >
               <AppButton type="button" variant="danger"><IconTrash />Удалить книгу</AppButton>
            </AppConfirm>
            <p role="status" class="text-sm text-muted">{{ note }}</p>
         </div>
      </form>

      <BookFiles :book="book" />
   </div>
</template>
