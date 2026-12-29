<script setup lang="ts">
import type { Book } from '~/lib/types'
import { IconAlignLeft2, IconHeadphones, IconTrash, IconUpload, IconX } from '@tabler/icons-vue'
import { AUDIO_EXTENSIONS } from '#shared/books'
import AppButton from '~/components/ui/AppButton.vue'
import AppConfirm from '~/components/ui/AppConfirm.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppProgress from '~/components/ui/AppProgress.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useBookEditing } from '~/composables/useCatalogAdmin'
import { useUploads } from '~/composables/useUploads'
import { duration, megabytes } from '~/lib/format'

const { book } = defineProps<{ book: Book }>()
const uploads = useUploads()
const { removeFile } = useBookEditing()
const { error, run: remove } = useAction(async (id: string) => removeFile(id))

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
      <h2 class="mb-6 text-xl leading-10 font-bold">Файлы</h2>
      <ul v-if="book.files.length + own.length > 0" class="divide-y divide-line rounded-2xl border border-line">
         <li v-for="file in book.files" :key="file.id" class="flex items-center gap-3 py-2 pr-2 pl-4">
            <component :is="file.type === 'epub' ? IconAlignLeft2 : IconHeadphones" class="size-5 shrink-0 text-primary" />
            <div class="min-w-0 flex-1">
               <p class="line-clamp-2 font-medium wrap-anywhere">{{ file.name }}</p>
               <p class="text-sm text-muted">
                  {{ [megabytes(file.size), file.durationMs > 0 && duration(file.durationMs)].filter(Boolean).join(' · ') }}
               </p>
            </div>
            <AppConfirm
               title="Удалить файл?"
               :text="file.type === 'audio' ? `${file.name} удалится вместе с главами` : `Удалится ${file.name}`"
               action="Удалить"
               @confirm="remove(file.id)"
            >
               <AppIconButton label="Удалить файл" class="text-muted"><IconTrash class="size-5" /></AppIconButton>
            </AppConfirm>
         </li>
         <li v-for="item in own" :key="item.key" class="py-3 pr-2 pl-4">
            <div class="flex items-center gap-3">
               <p class="min-w-0 flex-1 truncate font-medium">{{ item.name }}</p>
               <template v-if="item.error">
                  <AppButton variant="soft" @click="uploads.retry(item)">Повторить</AppButton>
                  <AppIconButton label="Убрать из списка" class="text-muted" @click="uploads.forget(item.key)"
                     ><IconX class="size-5"
                  /></AppIconButton>
               </template>
               <span v-else class="pr-2 text-sm text-muted tabular-nums">{{ Math.round(item.progress * 100) }}%</span>
            </div>
            <p v-if="item.error" role="alert" class="text-sm text-accent">{{ item.error }}</p>
            <AppProgress v-else :value="item.progress" :label="`Загружаем: ${item.name}`" class="mt-2 mr-2" />
         </li>
      </ul>
      <AppRefusal :text="error" class="mt-3" />
      <label
         class="mt-3 flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed p-4 text-center transition focus-within:border-primary"
         :class="isOver ? 'border-primary bg-soft' : 'border-line'"
         @dragover.prevent="isOver = true"
         @dragleave="isOver = false"
         @drop.prevent="drop"
      >
         <input type="file" multiple :accept="accept" class="sr-only" @change="pick" />
         <span class="flex items-center gap-2 font-semibold text-primary"><IconUpload class="size-5" />Загрузить файлы</span>
         <span class="text-sm text-muted">EPUB, MP3, M4A, M4B или AAC, можно несколько сразу</span>
      </label>
   </section>
</template>
