<script setup lang="ts">
import type { FileType } from '#shared/books'
import type { Book } from '~/lib/types'
import { IconAlignLeft2, IconCheck, IconDeviceMobileDown, IconHeadphones, IconTrash, IconX } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppProgress from '~/components/ui/AppProgress.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useSaved } from '~/composables/useSaved'
import { megabytes } from '~/lib/format'
import { t } from '~/lib/i18n'

// The text and the recording are kept on the device apart: one weighs a megabyte, the other hundreds.
const { book } = defineProps<{ book: Book }>()
const saved = useSaved()
const { error, run: save } = useAction(async (type: FileType) => saved.save(book, type))
const { error: removeError, run: remove } = useAction(async (type: FileType) => saved.remove(book.id, type))

const kinds = computed(() =>
   (
      [
         { type: 'epub', label: t('words.text'), icon: IconAlignLeft2 },
         { type: 'audio', label: t('words.audio'), icon: IconHeadphones },
      ] as const
   )
      .filter(({ type }) => book.files.some((file) => file.type === type))
      .map((kind) => ({ ...kind, ...saved.stateOf(book, kind.type) }))
      // What is here already can be deleted anywhere.
      .filter(({ isSaved, isLoading: loads }) => saved.canSave || isSaved || loads),
)
const isLoading = computed(() => kinds.value.some((kind) => kind.isLoading))

watch(
   () => book.files,
   () => void saved.tidy(book).catch(console.error),
   { immediate: true },
)
</script>

<template>
   <section v-if="kinds.length > 0" class="rounded-2xl border border-line px-4 py-3">
      <h2 class="text-sm font-semibold">{{ t('saved.title') }}</h2>
      <ul class="mt-1">
         <li
            v-for="{ type, label, icon, size, got, isSaved, isLoading: loads } in kinds"
            :key="type"
            class="flex h-11 items-center gap-2"
         >
            <component :is="icon" class="size-5 shrink-0 text-muted" />
            <span class="mr-auto min-w-0">
               <span class="block truncate text-sm">{{ label }}, {{ megabytes(size) }}</span>
               <AppProgress v-if="loads" :value="got / size" :label="t('saved.saving', { what: label })" class="mt-1 w-28" />
            </span>
            <template v-if="isSaved">
               <IconCheck class="size-5 text-done" :aria-label="t('saved.isSaved')" />
               <AppIconButton :label="t('saved.remove', { what: label })" class="-mr-2.5 text-muted" @click="remove(type)"
                  ><IconTrash class="size-5"
               /></AppIconButton>
            </template>
            <AppIconButton
               v-else-if="loads"
               :label="t('saved.cancel', { what: label })"
               class="-mr-2.5 text-muted"
               @click="remove(type)"
               ><IconX class="size-5"
            /></AppIconButton>
            <AppButton
               v-else
               variant="plain"
               class="-mr-4 text-primary"
               :aria-label="t('saved.save', { what: label })"
               @click="save(type)"
            >
               <IconDeviceMobileDown />{{ t('common.save') }}
            </AppButton>
         </li>
      </ul>
      <AppRefusal :text="error || removeError || (isLoading ? saved.problem : '')" class="mt-2" />
   </section>
</template>
