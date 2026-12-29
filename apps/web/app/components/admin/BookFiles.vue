<script setup lang="ts">
import type { Book } from '~/lib/types'
import { IconAlignLeft2, IconHeadphones, IconTrash, IconUpload, IconX } from '@tabler/icons-vue'
import { AUDIO_EXTENSIONS } from '#shared/books'
import NameInput from '~/components/admin/NameInput.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppConfirm from '~/components/ui/AppConfirm.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppProgress from '~/components/ui/AppProgress.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useBookEditing } from '~/composables/useCatalogAdmin'
import { useUploads } from '~/composables/useUploads'
import { textsOf, textTitle } from '~/lib/bookTexts'
import { count, duration, megabytes } from '~/lib/format'
import { t } from '~/lib/i18n'

const { book } = defineProps<{ book: Book }>()
const uploads = useUploads()
const { removeFile, renameFile } = useBookEditing()
const { error, run: remove } = useAction(async (id: string) => removeFile(id))
const { error: renameError, run: rename } = useAction(async (id: string, title: string) => renameFile({ id, title }))
const hasTexts = computed(() => textsOf(book).length > 1)

const factsOf = ({ type, name, title, size, pages, durationMs }: Book['files'][number]) =>
   [
      type === 'epub' && title !== null && name,
      megabytes(size),
      pages !== null && count(pages, 'count.pages'),
      durationMs > 0 && duration(durationMs),
   ]
      .filter(Boolean)
      .join(' · ')
const accept = ['epub', ...AUDIO_EXTENSIONS].map((extension) => `.${extension}`).join(',')
const own = computed(() => uploads.items.filter(({ bookId }) => bookId === book.id))
const isOver = ref(false)

function add(files: FileList | null | undefined): void {
   uploads.add(book.id, [...(files ?? [])])
}

function pick(event: Event): void {
   const input = event.target as HTMLInputElement
   add(input.files)
   input.value = ''
}

function drop(event: DragEvent): void {
   isOver.value = false
   add(event.dataTransfer?.files)
}
</script>

<template>
   <section>
      <h2 class="mb-6 text-xl leading-10 font-bold">{{ t('words.files') }}</h2>
      <ul v-if="book.files.length + own.length > 0" class="divide-y divide-line rounded-2xl border border-line">
         <li v-for="file in book.files" :key="file.id" class="flex items-center gap-3 py-2 pr-2 pl-4">
            <component :is="file.type === 'epub' ? IconAlignLeft2 : IconHeadphones" class="size-5 shrink-0 text-primary" />
            <div class="min-w-0 flex-1">
               <!-- Without a name of its own an edition is called as its file. -->
               <NameInput
                  v-if="file.type === 'epub'"
                  :name="textTitle(file)"
                  :label="t('files.title', { title: textTitle(file) })"
                  optional
                  class="-ml-2 w-full text-ellipsis"
                  @rename="rename(file.id, $event)"
               />
               <p v-else class="line-clamp-2 font-medium wrap-anywhere">{{ file.name }}</p>
               <p class="text-sm wrap-anywhere text-muted">{{ factsOf(file) }}</p>
            </div>
            <AppConfirm
               :title="t('files.deleteTitle')"
               :text="t(file.type === 'audio' ? 'files.deleteAudio' : 'files.deleteText', { name: file.name })"
               :action="t('common.delete')"
               @confirm="remove(file.id)"
            >
               <AppIconButton :label="t('files.delete', { name: file.name })" class="text-muted"
                  ><IconTrash class="size-5"
               /></AppIconButton>
            </AppConfirm>
         </li>
         <li v-for="item in own" :key="item.key" class="py-3 pr-2 pl-4">
            <div class="flex items-center gap-3">
               <p class="min-w-0 flex-1 truncate font-medium">{{ item.name }}</p>
               <template v-if="item.error">
                  <AppButton variant="soft" @click="uploads.retry(item)">{{ t('common.retry') }}</AppButton>
                  <AppIconButton :label="t('files.forget')" class="text-muted" @click="uploads.forget(item.key)"
                     ><IconX class="size-5"
                  /></AppIconButton>
               </template>
               <span v-else class="pr-2 text-sm text-muted tabular-nums">{{ Math.round(item.progress * 100) }}%</span>
            </div>
            <p v-if="item.error" role="alert" class="text-sm text-accent">{{ item.error }}</p>
            <AppProgress v-else :value="item.progress" :label="t('files.uploading', { name: item.name })" class="mt-2 mr-2" />
         </li>
      </ul>
      <p v-if="hasTexts" class="mt-3 text-sm text-muted">
         {{ t('files.editionHint') }}
      </p>
      <AppRefusal :text="error || renameError" class="mt-3" />
      <label
         class="mt-3 flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed p-4 text-center transition focus-within:border-primary"
         :class="isOver ? 'border-primary bg-soft' : 'border-line'"
         @dragover.prevent="isOver = true"
         @dragleave="isOver = false"
         @drop.prevent="drop"
      >
         <input type="file" multiple :accept="accept" class="sr-only" @change="pick" />
         <span class="flex items-center gap-2 font-semibold text-primary"
            ><IconUpload class="size-5" />{{ t('files.upload') }}</span
         >
         <span class="text-sm text-muted">{{ t('files.uploadHint') }}</span>
         <span class="text-sm text-balance text-muted">{{ t('files.orderHint') }}</span>
      </label>
   </section>
</template>
