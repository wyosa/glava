<script setup lang="ts">
import type { Status } from '#shared/books'
import type { Book } from '~/lib/types'
import {
   IconArrowRight,
   IconBook,
   IconDownload,
   IconPencil,
   IconPlayerPauseFilled,
   IconPlayerPlayFilled,
} from '@tabler/icons-vue'
import BookSaved from '~/components/books/BookSaved.vue'
import RatingStars from '~/components/books/RatingStars.vue'
import StatusPicker from '~/components/books/StatusPicker.vue'
import TextPicker from '~/components/books/TextPicker.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppMenu from '~/components/ui/AppMenu.vue'
import AppMenuItem from '~/components/ui/AppMenuItem.vue'
import AppProgress from '~/components/ui/AppProgress.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useBookMarks } from '~/composables/useBooks'
import { usePlayer } from '~/composables/usePlayer'
import { useSession } from '~/composables/useSession'
import { readyText, textsOf, textTitle } from '~/lib/bookTexts'
import { downloadUrl } from '~/lib/files'
import { percentRead } from '~/lib/format'
import { t } from '~/lib/i18n'
import { nextInSeries } from '~/lib/series'
import { showsPlace } from '~/lib/statuses'

const { book } = defineProps<{ book: Book }>()
const player = usePlayer()
const { isStaff } = useSession()
const { setStatus, setRating, pickedRating, pickedStatus } = useBookMarks()
const { error: statusError, run: mark } = useAction(setStatus)
const { error: ratingError, run: rate } = useAction(setRating)

const texts = computed(() => textsOf(book))
// With several texts and none chosen for good, "Read" asks which one.
const ready = computed(() => readyText(book))
const pickerOpen = ref(false)
const hasAudio = computed(() => book.files.some(({ type }) => type === 'audio'))
const status = computed(() => (pickedStatus.value === undefined ? (book.progress?.status ?? null) : pickedStatus.value))
const plays = computed(() => player.isPlaying && player.book?.id === book.id)
const next = computed(() => (book.progress?.status === 'done' ? nextInSeries(book) : undefined))
const percent = computed(() => percentRead(book.progress?.percent ?? 0))

function pick(picked: Status | null): void {
   // A sound that goes on would make it a book being read again.
   if (picked === 'dropped' && plays.value) {
      player.pause()
   }
   void mark({ id: book.id, status: picked })
}
</script>

<template>
   <div class="space-y-4">
      <div v-if="texts.length > 0 || hasAudio" class="grid auto-cols-fr grid-flow-col gap-2.5 md:grid-flow-row">
         <div v-if="texts.length > 0">
            <AppButton v-if="ready" as-child size="lg" class="w-full">
               <NuxtLink :to="{ name: 'read-id', params: { id: book.id }, query: { text: ready.id } }"
                  ><IconBook />{{ t('book.read') }}</NuxtLink
               >
            </AppButton>
            <AppButton v-else size="lg" class="w-full" @click="pickerOpen = true"><IconBook />{{ t('book.read') }}</AppButton>
            <!-- Under both buttons it would seem to change the recording too. -->
            <div v-if="ready && texts.length > 1" class="mt-1 flex items-center gap-2 text-sm">
               <span class="mr-auto min-w-0 truncate text-muted">{{ textTitle(ready) }}</span>
               <AppButton variant="plain" class="-mr-4 text-primary" @click="pickerOpen = true">{{
                  t('book.changeText')
               }}</AppButton>
            </div>
         </div>
         <AppButton v-if="hasAudio" size="lg" @click="plays ? player.pause() : player.open(book)">
            <IconPlayerPauseFilled v-if="plays" /><IconPlayerPlayFilled v-else />{{
               plays ? t('player.pause') : t('player.listen')
            }}
         </AppButton>
      </div>

      <TextPicker v-if="texts.length > 1" v-model:open="pickerOpen" :book="book" />

      <div v-if="showsPlace(book.progress?.status) && percent > 0">
         <AppProgress :value="percent / 100" :label="t('book.progress')" reading />
         <p class="mt-1.5 text-sm text-muted">{{ t('book.progressPercent', { percent }) }}</p>
      </div>

      <StatusPicker :status="status" @pick="pick" />

      <div class="flex items-center justify-between">
         <span class="text-sm text-muted">{{ t('book.yourRating') }}</span>
         <RatingStars
            :value="pickedRating === undefined ? book.ownRating : pickedRating"
            class="-mr-2.5 md:-mr-1.5"
            @rate="rate({ id: book.id, value: $event })"
         />
      </div>
      <AppRefusal :text="statusError || ratingError" />

      <AppButton v-if="next" as-child variant="soft" size="lg" class="w-full">
         <NuxtLink :to="{ name: 'books-id', params: { id: next.id } }">
            <span class="min-w-0 truncate">{{ t('book.next', { title: next.title }) }}</span><IconArrowRight />
         </NuxtLink>
      </AppButton>

      <BookSaved :book="book" />

      <div class="flex flex-wrap gap-2 md:flex-col">
         <AppMenu v-if="texts.length > 1">
            <AppButton variant="soft" class="flex-1 md:flex-auto"><IconDownload />{{ t('book.download') }}</AppButton>
            <template #items>
               <AppMenuItem v-for="text in texts" :key="text.id" as-child>
                  <a :href="downloadUrl(text.id)" download class="max-w-72"
                     ><span class="truncate">{{ textTitle(text) }}</span></a
                  >
               </AppMenuItem>
            </template>
         </AppMenu>
         <AppButton v-else-if="ready" as-child variant="soft" class="flex-1 md:flex-auto">
            <a :href="downloadUrl(ready.id)" download><IconDownload />{{ t('book.download') }}</a>
         </AppButton>
         <AppButton v-if="isStaff" as-child variant="soft" class="flex-1 md:flex-auto">
            <NuxtLink :to="{ name: 'admin-books-id', params: { id: book.id } }"><IconPencil />{{ t('book.edit') }}</NuxtLink>
         </AppButton>
      </div>
   </div>
</template>
