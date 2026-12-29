<script setup lang="ts">
import type { TocItem } from 'foliate-js/view.js'
import type { TextPlace } from '#shared/links'
import type { Spot } from '~/lib/bookPages'
import type { Found, ReadSection, Span } from '~/lib/bookSearch'
import { IconArrowBackUp, IconArrowDown, IconArrowRight, IconArrowUp, IconHeadphones, IconX } from '@tabler/icons-vue'
import { useWindowSize } from '@vueuse/core'
import BookSearch from '~/components/reader/BookSearch.vue'
import EpubView from '~/components/reader/EpubView.vue'
import LookForm from '~/components/reader/LookForm.vue'
import PageCount from '~/components/reader/PageCount.vue'
import ReaderFooter from '~/components/reader/ReaderFooter.vue'
import ReaderHeader from '~/components/reader/ReaderHeader.vue'
import ReaderPill from '~/components/reader/ReaderPill.vue'
import TocList from '~/components/reader/TocList.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import AppSheet from '~/components/ui/AppSheet.vue'
import { useBook } from '~/composables/useBooks'
import { usePlayer } from '~/composables/usePlayer'
import { useEpub, useReaderLook, useTextPosition } from '~/composables/useReader'
import { useReaderMoves } from '~/composables/useReaderMoves'
import { screenOf, screensOf } from '~/lib/bookPages'
import { isPhone, themeColors } from '~/lib/readerLook'
import { nextInSeries } from '~/lib/series'
import { bookTitle } from '~/lib/titles'

definePageMeta({ layout: false })

const route = useRoute('read-id')
const { id } = route.params
const { data: book, error: bookError, refetch: refetchBook } = useBook(id)
const text = computed(() => book.value?.files.find(({ type }) => type === 'epub'))
const { data: file, error: fileError, refetch: refetchFile } = useEpub(() => text.value?.id)
const look = useReaderLook()
const player = usePlayer()

const view = useTemplateRef<{
   goTo: (target: string) => Promise<unknown>
   goToPlace: (place: TextPlace) => Promise<void>
   goToWord: (span: Span) => Promise<void>
   unmark: () => void
   read: () => Promise<ReadSection[]>
   goToScreen: (screen: number) => Promise<void>
   next: () => Promise<void>
   prev: () => Promise<void>
}>('view')
const { start, save } = useTextPosition(id, async (cfi) => view.value?.goTo(cfi))
const { pages, place, screen, returns, isAway, ...moves } = useReaderMoves(() => view.value, book, save)
const toc = shallowRef<TocItem[]>([])
const passed = computed(() =>
   pages.value && place.value ? screenOf(pages.value, { ...place.value, screen: place.value.passed }) : 0,
)
const panelsShown = ref(true)
const tocOpen = ref(false)
const lookOpen = ref(false)
const isBroken = ref(false)

const isScrolled = computed(() => look.value.flow === 'scrolled')
const hasEarlier = computed(() => isScrolled.value && place.value?.isStart && screen.value > 0)
const hasLater = computed(
   () => isScrolled.value && place.value?.isEnd && pages.value && screen.value < screensOf(pages.value) - 1,
)

// The reader colours the whole document: its sheets open outside of the page.
useHead({
   title: () => book.value && bookTitle(book.value),
   htmlAttrs: { 'data-theme': () => look.value.theme },
   meta: [{ name: 'theme-color', content: () => themeColors[look.value.theme].page }],
})

const note = shallowRef<{ lines: string[]; href: string }>()
const noteOpen = ref(false)
const searchOpen = ref(false)
const query = ref('')
const read = computed(() => (place.value?.letters ? async () => view.value?.read() ?? [] : undefined))

function showNote(found: { lines: string[]; href: string }): void {
   note.value = found
   noteOpen.value = true
}

async function follow(href: string): Promise<void> {
   noteOpen.value = false
   await moves.lookAt(href)
}

async function find(word: Found): Promise<void> {
   searchOpen.value = false
   await moves.lookAtWord(word)
}

const next = computed(() =>
   pages.value?.isExact && screen.value >= screensOf(pages.value) - 1 && book.value ? nextInSeries(book.value) : undefined,
)

// The place to save comes when the scrolling has stopped, and the numbers do not wait for it.
function onScroll(spot: Spot): void {
   if (place.value) {
      place.value = { ...place.value, ...spot }
   }
}

// On a computer the panels stand beside the text; on a phone they cover it.
const { width, height } = useWindowSize()
function onTurn(): void {
   if (isPhone({ width: width.value, height: height.value })) {
      panelsShown.value = false
   }
}

async function openChapter(chapter: string): Promise<void> {
   tocOpen.value = false
   await moves.goTo(chapter)
}

async function retry(): Promise<void> {
   await refetchBook()
   await refetchFile()
}

onBeforeUnmount(() => {
   if (document.fullscreenElement) {
      void document.exitFullscreen()
   }
})
</script>

<template>
   <main class="fixed inset-0 overflow-hidden bg-page text-page-ink">
      <EpubView
         v-if="book && file && start !== undefined && !isBroken"
         ref="view"
         :file="file"
         :start="start"
         :look="look"
         class="absolute inset-0 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
         @toc="toc = $event"
         @pages="pages = $event"
         @relocate="moves.onRelocate"
         @scroll="onScroll"
         @tap="panelsShown = !panelsShown"
         @turn="onTurn"
         @note="showNote"
         @follow="follow"
         @fail="isBroken = true"
      />
      <p v-else-if="isBroken" class="grid h-full place-items-center px-8 text-center">
         Файл книги не открылся. Возможно, он повреждён
      </p>
      <p v-else-if="book && !text" class="grid h-full place-items-center">У этой книги нет текста</p>
      <AppLoading v-else :error="bookError ?? fileError" class="h-full" @retry="retry" />

      <PageCount
         v-if="pages && place && !isScrolled"
         :pages="pages"
         :screen="screen"
         class="pointer-events-none absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] h-5 px-6"
      />

      <Transition
         enter-active-class="transition duration-200"
         leave-active-class="transition duration-200"
         enter-from-class="-translate-y-full"
         leave-to-class="-translate-y-full"
      >
         <ReaderHeader
            v-show="panelsShown"
            v-model:look="look"
            v-model:query="query"
            :read="read"
            :book="book"
            :toc="toc"
            :chapter="place?.href"
            class="absolute inset-x-0 top-0"
            @back="navigateTo({ name: 'books-id', params: { id } }, { replace: true })"
            @open="openChapter"
            @search="searchOpen = true"
            @find="find"
            @listen="moves.settle()"
         />
      </Transition>
      <ReaderPill
         v-if="hasEarlier"
         class="absolute top-[calc(env(safe-area-inset-top)+4.25rem)] left-1/2 -translate-x-1/2"
         @click="view?.prev()"
      >
         <IconArrowUp />Раньше
      </ReaderPill>

      <div class="absolute inset-x-0 bottom-0">
         <!-- With the panels away it lies in the margin under the text. -->
         <div
            class="pointer-events-none absolute inset-x-0 flex flex-col items-center gap-2 *:pointer-events-auto"
            :class="
               panelsShown
                  ? 'bottom-[calc(100%+max(1rem,env(safe-area-inset-bottom)))]'
                  : 'bottom-[max(0.5rem,env(safe-area-inset-bottom))]'
            "
         >
            <AppRefusal :text="player.error" class="mx-4 shadow-float" />
            <ReaderPill v-if="hasLater" @click="view?.next()">Дальше<IconArrowDown /></ReaderPill>
            <ReaderPill v-else-if="next" @click="navigateTo({ name: 'books-id', params: { id: next.id } })">
               <span class="truncate">Дальше в серии: {{ next.title }}</span
               ><IconArrowRight />
            </ReaderPill>
            <ReaderPill v-if="isAway" @click="moves.goToVoice()"><IconHeadphones />К месту в аудио</ReaderPill>
            <div v-else-if="returns.length > 0" class="flex items-center rounded-full bg-panel shadow-float">
               <button type="button" class="flex h-10 items-center gap-2 pr-2 pl-5 text-sm font-semibold" @click="moves.goBack()">
                  <IconArrowBackUp class="size-5" />
                  {{ returns.at(-1)?.page ? `Вернуться на стр. ${returns.at(-1)?.page}` : 'Вернуться' }}
               </button>
               <button
                  type="button"
                  class="grid size-10 place-items-center rounded-full opacity-60"
                  aria-label="Остаться здесь"
                  @click="moves.stay()"
               >
                  <IconX class="size-4" />
               </button>
            </div>
         </div>
         <Transition
            enter-active-class="transition duration-200"
            leave-active-class="transition duration-200"
            enter-from-class="translate-y-full"
            leave-to-class="translate-y-full"
         >
            <ReaderFooter
               v-if="book && pages && place"
               v-show="panelsShown"
               :book="book"
               :pages="pages"
               :screen="screen"
               :passed="passed"
               :jump="moves.goToScreen"
               @toc="tocOpen = true"
               @look="lookOpen = true"
               @listen="moves.settle()"
            />
         </Transition>
      </div>

      <!-- A phone opens from the bottom what a computer opens at the buttons of the header. -->
      <AppSheet v-model:open="tocOpen" title="Оглавление" class="h-[80dvh] bg-panel text-page-ink">
         <TocList :items="toc" :current="place?.href" @open="openChapter" />
      </AppSheet>
      <AppSheet v-model:open="lookOpen" title="Настройки чтения" clear class="bg-panel text-page-ink">
         <LookForm v-model="look" />
      </AppSheet>
      <AppSheet v-model:open="searchOpen" title="Поиск по книге" class="h-[85dvh] bg-panel text-page-ink">
         <BookSearch v-if="read" v-model="query" :read="read" @open="find" />
      </AppSheet>
      <AppSheet v-model:open="noteOpen" title="Сноска" clear class="bg-panel text-page-ink">
         <p v-for="(line, i) in note?.lines" :key="i" class="mb-2 leading-relaxed">{{ line }}</p>
         <AppButton v-if="note" variant="plain" class="-ml-4 text-primary" @click="follow(note.href)">Открыть в тексте</AppButton>
      </AppSheet>
      <!-- A page cannot turn the screen down, so it lays a shade over everything, the sheets too. -->
      <Teleport to="body">
         <div
            v-if="look.brightness < 100"
            class="pointer-events-none fixed inset-0 z-100 bg-black"
            :style="{ opacity: 1 - look.brightness / 100 }"
         />
      </Teleport>
   </main>
</template>
