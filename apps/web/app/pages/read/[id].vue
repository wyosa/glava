<script setup lang="ts">
import type { TocItem } from 'foliate-js/view.js'
import type { TextPlace } from '#shared/links'
import type { Spot } from '~/lib/bookPages'
import type { Found, ReadSection, Span } from '~/lib/bookSearch'
import type { Box } from '~/lib/bookSelection'
import { IconArrowBackUp, IconArrowRight, IconHeadphones, IconX } from '@tabler/icons-vue'
import { useElementSize, useWindowSize } from '@vueuse/core'
import BookHelper from '~/components/helper/BookHelper.vue'
import PickedWindow from '~/components/helper/PickedWindow.vue'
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
import { useBarColor } from '~/composables/useBarColor'
import { useBookHelper } from '~/composables/useBookHelper'
import { useBook, useBookMarks } from '~/composables/useBooks'
import { usePicked } from '~/composables/usePicked'
import { usePlayer } from '~/composables/usePlayer'
import { useEpub, useReaderLook, useTextPosition } from '~/composables/useReader'
import { useReaderMoves } from '~/composables/useReaderMoves'
import { screenOf, screensOf } from '~/lib/bookPages'
import { textsOf, usualText } from '~/lib/bookTexts'
import { t } from '~/lib/i18n'
import { barColor, isPhone } from '~/lib/readerLook'
import { nextInSeries } from '~/lib/series'
import { bookTitle } from '~/lib/titles'

definePageMeta({ layout: false })

const route = useRoute('read-id')
const { id } = route.params
const { data: book, error: bookError, refetch: refetchBook } = useBook(id)
// The text the person has picked. It stays while the reader is open, whatever is read on the other devices meanwhile.
const textId = ref<string>()
watch(
   book,
   (now) => {
      const texts = now ? textsOf(now) : []
      if (now && !texts.some((text) => text.id === textId.value)) {
         textId.value = (texts.find((text) => text.id === route.query.text) ?? usualText(now))?.id
      }
   },
   { immediate: true },
)
// With one text there is nothing to choose from later. Without a network the first page turned tells the same.
const { openText } = useBookMarks()
watch(
   textId,
   (opened) => {
      if (opened !== undefined && book.value && textsOf(book.value).length > 1) {
         void openText(id, opened).catch(() => undefined)
      }
   },
   { immediate: true },
)
const { data: file, error: fileError, refetch: refetchFile } = useEpub(textId)
const look = useReaderLook()
const player = usePlayer()

const view = useTemplateRef<{
   goTo: (target: string) => Promise<unknown>
   goToPlace: (place: TextPlace) => Promise<void>
   goToWord: (span: Span) => Promise<void>
   unmark: () => void
   read: () => Promise<ReadSection[]>
   goToScreen: (screen: number) => Promise<void>
   boxOf: (span: Span) => Box | undefined
   markAsked: (span: Span | undefined) => void
   dropSelection: () => void
}>('view')
const { start, save } = useTextPosition(id, textId, async (cfi) => view.value?.goTo(cfi))
const { pages, place, screen, returns, isAway, ...moves } = useReaderMoves(() => view.value, { book, textId }, save)
const toc = shallowRef<TocItem[]>([])
const passed = computed(() =>
   pages.value && place.value ? screenOf(pages.value, { ...place.value, screen: place.value.passed }) : 0,
)
const panelsShown = ref(true)
const tocOpen = ref(false)
const lookOpen = ref(false)
const isBroken = ref(false)

const isScrolled = computed(() => look.value.flow === 'scrolled')

// The reader colours the whole document: its sheets open outside of the page.
useHead({
   title: () => book.value && bookTitle(book.value),
   htmlAttrs: { 'data-theme': () => look.value.theme },
})
useBarColor(() => barColor(look.value))

const note = shallowRef<{ lines: string[]; href: string }>()
const noteOpen = ref(false)
const searchOpen = ref(false)
const query = ref('')
const read = computed(() => (place.value?.letters[0] ? async () => view.value?.read() ?? [] : undefined))

// As far as the person has read: to the end of what is on the screen. A picture has no words, and everything before it is read.
const seen = computed<TextPlace | undefined>(() => {
   const lower = place.value?.letters.at(-1)
   return lower ? { section: lower.section, at: Math.min(1, lower.to) } : place.value && { section: place.value.section, at: 0 }
})
const helper = useBookHelper(id, textId, () => seen.value)
const helperOpen = ref(false)
const words = usePicked(() => view.value, helper)
watch(place, () => {
   words.follow()
})
const { height: headerHeight } = useElementSize(useTemplateRef<ComponentPublicInstance>('header'), undefined, {
   box: 'border-box',
})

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

const backText = computed(() => {
   const page = returns.value.at(-1)?.page
   return page !== undefined && page !== '' ? t('reader.goBackTo', { page }) : t('reader.goBack')
})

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
   <!-- Safari takes what is fixed at the top for a header and paints the bar with the clock flat. Under zero it does not. -->
   <main class="fixed inset-0 -z-1 overflow-hidden bg-page text-page-ink">
      <EpubView
         v-if="book && file && start !== undefined && !isBroken"
         :key="textId"
         ref="view"
         :file="file"
         :start="start"
         :look="look"
         :covered="words.isTalking"
         class="absolute inset-0"
         @toc="toc = $event"
         @pages="pages = $event"
         @relocate="moves.onRelocate"
         @scroll="onScroll"
         @tap="panelsShown = !panelsShown"
         @turn="onTurn"
         @note="showNote"
         @follow="follow"
         @select="helper.isOn && words.onSelect($event)"
         @release="words.close()"
         @jump="moves.goToScreen"
         @fail="isBroken = true"
      />
      <p v-else-if="isBroken" class="grid h-full place-items-center px-8 text-center">
         {{ t('reader.broken') }}
      </p>
      <p v-else-if="book && !textId" class="grid h-full place-items-center">{{ t('reader.noText') }}</p>
      <AppLoading v-else :error="bookError ?? fileError" class="h-full" @retry="retry" />

      <PageCount
         v-if="pages && place && !isScrolled"
         :pages="pages"
         :screen="screen"
         class="pointer-events-none absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] h-5 pr-[calc(env(safe-area-inset-right)+1.5rem)] pl-[calc(env(safe-area-inset-left)+1.5rem)]"
      />

      <Transition
         enter-active-class="transition duration-200"
         leave-active-class="transition duration-200"
         enter-from-class="-translate-y-[calc(100%+max(0.5rem,env(safe-area-inset-top)))]"
         leave-to-class="-translate-y-[calc(100%+max(0.5rem,env(safe-area-inset-top)))]"
      >
         <ReaderHeader
            v-show="panelsShown"
            ref="header"
            v-model:look="look"
            v-model:query="query"
            :read="read"
            :helper="helper"
            :seen="seen"
            :book="book"
            :toc="toc"
            :chapter="place?.href"
            class="absolute inset-x-5 top-[max(0.5rem,env(safe-area-inset-top))] md:inset-x-0 md:top-0"
            @back="navigateTo({ name: 'books-id', params: { id } }, { replace: true })"
            @open="openChapter"
            @search="searchOpen = true"
            @find="find"
            @listen="moves.settle()"
         />
      </Transition>

      <!-- The text takes the touches around a panel that hangs over it. -->
      <div class="pointer-events-none absolute inset-x-0 bottom-0">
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
            <ReaderPill v-if="next" @click="navigateTo({ name: 'books-id', params: { id: next.id } })">
               <span class="truncate">{{ t('reader.nextInSeries', { title: next.title }) }}</span><IconArrowRight />
            </ReaderPill>
            <ReaderPill v-if="isAway" @click="moves.goToVoice()"><IconHeadphones />{{ t('reader.toVoice') }}</ReaderPill>
            <div v-else-if="returns.length > 0" class="flex items-center rounded-full bg-panel shadow-float">
               <button type="button" class="flex h-10 items-center gap-2 pr-2 pl-5 text-sm font-semibold" @click="moves.goBack()">
                  <IconArrowBackUp class="size-5" />
                  {{ backText }}
               </button>
               <button
                  type="button"
                  class="grid size-10 place-items-center rounded-full opacity-60"
                  :aria-label="t('reader.stay')"
                  @click="moves.stay()"
               >
                  <IconX class="size-4" />
               </button>
            </div>
         </div>
         <Transition
            enter-active-class="transition duration-200"
            leave-active-class="transition duration-200"
            enter-from-class="translate-y-[calc(100%+max(0.5rem,env(safe-area-inset-bottom)))]"
            leave-to-class="translate-y-[calc(100%+max(0.5rem,env(safe-area-inset-bottom)))]"
         >
            <ReaderFooter
               v-if="book && pages && place"
               v-show="panelsShown"
               :book="book"
               :pages="pages"
               :screen="screen"
               :passed="passed"
               :jump="moves.goToScreen"
               :can-ask="helper.isOn && read !== undefined"
               class="pointer-events-auto"
               @toc="tocOpen = true"
               @look="lookOpen = true"
               @helper="helperOpen = true"
               @listen="moves.settle()"
            />
         </Transition>
      </div>

      <!-- A phone opens from the bottom what a computer opens at the buttons of the header. -->
      <AppSheet v-model:open="tocOpen" :title="t('reader.contents')" class="h-[80dvh]">
         <TocList :items="toc" :current="place?.href" @open="openChapter" />
      </AppSheet>
      <AppSheet v-model:open="lookOpen" :title="t('reader.look')" clear>
         <LookForm v-model="look" />
      </AppSheet>
      <AppSheet v-model:open="searchOpen" :title="t('reader.search')" class="h-[85dvh]">
         <BookSearch v-if="read" v-model="query" :read="read" @open="find" />
      </AppSheet>
      <AppSheet v-model:open="helperOpen" :title="t('helper.title')" class="h-[85dvh]">
         <BookHelper v-if="read" :helper="helper" :read="read" :seen="seen" />
      </AppSheet>
      <PickedWindow :helper="helper" :words="words" :taken="headerHeight" />
      <AppSheet v-model:open="noteOpen" :title="t('reader.note')" clear>
         <p v-for="(line, i) in note?.lines" :key="i" class="mb-2 leading-relaxed">{{ line }}</p>
         <AppButton v-if="note" variant="plain" class="-ml-4 text-primary" @click="follow(note.href)">{{
            t('reader.openNote')
         }}</AppButton>
      </AppSheet>
      <!-- A page cannot turn the screen down, so it lays a shade over everything, the sheets too. -->
      <Teleport to="body">
         <!-- Higher than the screen and with its black inside, or Safari would paint the bar with the clock in this black. -->
         <div
            v-if="look.brightness < 100"
            class="pointer-events-none fixed inset-x-0 -inset-y-1/10 z-100"
            :style="{ opacity: 1 - look.brightness / 100 }"
         >
            <div class="size-full bg-black" />
         </div>
      </Teleport>
   </main>
</template>
