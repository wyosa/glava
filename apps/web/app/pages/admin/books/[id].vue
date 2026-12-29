<script setup lang="ts">
import type { BookDraft } from '~/lib/bookForm'
import { IconExternalLink, IconSparkles, IconTrash } from '@tabler/icons-vue'
import { isNamed } from '#shared/books'
import BookFields from '~/components/admin/BookFields.vue'
import BookFiles from '~/components/admin/BookFiles.vue'
import ChapterEditor from '~/components/admin/ChapterEditor.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppConfirm from '~/components/ui/AppConfirm.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import AppSaveButton from '~/components/ui/AppSaveButton.vue'
import { useAction } from '~/composables/useAction'
import { useBook } from '~/composables/useBooks'
import { useBookEditing } from '~/composables/useCatalogAdmin'
import { useFresh } from '~/composables/useFresh'
import { useJobs } from '~/composables/useJobs'
import { draftOf, withSuggestion } from '~/lib/bookForm'
import { t } from '~/lib/i18n'

const route = useRoute('admin-books-id')
const { id } = route.params
const { data: book, error: loadError, refetch, asyncStatus } = useBook(id)
const { save, remove, suggest } = useBookEditing()
const { jobOf } = useJobs()
useHead({ title: () => book.value?.title })

// The form is filled once: a file that finishes uploading refreshes the book and must not wipe what is typed.
const { isFresh, take } = useFresh({ refetch, asyncStatus, error: loadError })
const draft = ref<BookDraft>()
watch(isFresh, () => {
   draft.value = book.value && draftOf(book.value)
})
const isUploading = ref(false)
const hasAudio = computed(() => book.value?.files.some(({ type }) => type === 'audio'))
// The model recognises a book by its files, or by the title and the author in the form.
const canFill = computed(() => {
   const hasFiles = book.value !== undefined && book.value.files.length > 0
   return hasFiles || (draft.value !== undefined && isNamed(draft.value))
})
const note = ref('')
const isSaved = ref(false)

const {
   busy,
   error,
   run: submit,
} = useAction(async () => {
   if (draft.value !== undefined) {
      await save({ id, form: draft.value })
      note.value = ''
      isSaved.value = true
   }
})
const {
   busy: thinks,
   error: suggestError,
   run: fill,
} = useAction(async () => {
   if (draft.value !== undefined) {
      const suggestion = await suggest(id, draft.value)
      draft.value = withSuggestion(draft.value, suggestion)
      await nextTick()
      note.value = t('bookForm.checkFilled')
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
      isSaved.value = false
   },
   { deep: true },
)
</script>

<template>
   <AppLoading v-if="!book || !draft" :error="loadError" @retry="take()" />
   <div v-else class="grid grid-cols-1 items-start gap-10 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:gap-y-6">
      <header class="flex flex-wrap items-center gap-2 xl:col-span-full">
         <h1 class="mr-auto text-2xl font-bold wrap-anywhere">{{ book.title }}</h1>
         <AppButton as-child variant="soft">
            <NuxtLink :to="{ name: 'books-id', params: { id } }"><IconExternalLink />{{ t('bookForm.open') }}</NuxtLink>
         </AppButton>
      </header>

      <!-- In one column the files go first: a new book starts with them, and the form is long. -->
      <form class="space-y-6 max-xl:order-last" @submit.prevent="submit()">
         <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-xl leading-10 font-bold">{{ t('bookForm.card') }}</h2>
            <AppButton type="button" variant="soft" :busy="thinks" :disabled="!canFill" @click="fill()">
               <IconSparkles v-if="!thinks" />{{ t('bookForm.fill') }}
            </AppButton>
            <p v-if="!canFill" class="w-full text-sm text-muted">
               {{ t('bookForm.fillHint') }}
            </p>
         </div>
         <AppRefusal :text="suggestError" />
         <BookFields v-model="draft" :job="jobOf(id)" @upload="isUploading = $event" />
         <AppRefusal :text="error || removeError" />
         <div class="flex flex-wrap items-center justify-end gap-3">
            <p role="status" :class="note ? 'mr-auto text-sm text-muted' : 'sr-only'">
               {{ isSaved ? t('common.saved') : note }}
            </p>
            <AppConfirm
               :title="t('bookForm.deleteTitle')"
               :text="t('bookForm.deleteText')"
               :action="t('common.delete')"
               @confirm="removeBook()"
            >
               <AppButton type="button" variant="danger" class="max-sm:flex-1"><IconTrash />{{ t('bookForm.delete') }}</AppButton>
            </AppConfirm>
            <AppSaveButton :busy="busy" :saved="isSaved" :disabled="isUploading" class="max-sm:flex-1" />
         </div>
      </form>

      <BookFiles :book="book" />

      <section v-if="hasAudio" class="min-w-0 space-y-5 border-t border-line pt-8 max-xl:order-last xl:col-span-full xl:mt-4">
         <h2 class="text-xl font-bold">{{ t('chapterEditor.title') }}</h2>
         <ChapterEditor :book="book" />
      </section>
   </div>
</template>
