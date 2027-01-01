<script setup lang="ts">
import type { TocItem } from 'foliate-js/view.js'
import type { TextPlace } from '#shared/links'
import type { BookHelper as Helper } from '~/composables/useBookHelper'
import type { Found, ReadSection } from '~/lib/bookSearch'
import type { ReaderLook } from '~/lib/readerLook'
import type { Book } from '~/lib/types'
import { IconChevronLeft, IconList, IconSearch, IconSettings, IconSparkles } from '@tabler/icons-vue'
import { useMediaQuery } from '@vueuse/core'
import BookHelper from '~/components/helper/BookHelper.vue'
import BookSearch from '~/components/reader/BookSearch.vue'
import FullscreenButton from '~/components/reader/FullscreenButton.vue'
import ListenButton from '~/components/reader/ListenButton.vue'
import LookForm from '~/components/reader/LookForm.vue'
import TocList from '~/components/reader/TocList.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppPopover from '~/components/ui/AppPopover.vue'
import { t } from '~/lib/i18n'
import { authorNames } from '~/lib/people'

const { book } = defineProps<{
   book?: Book
   toc: TocItem[]
   chapter?: string
   // Nothing to search in: the book is opening, or it is made of pictures.
   read?: () => Promise<ReadSection[]>
   helper: Helper
   seen?: TextPlace
}>()
const emit = defineEmits<{ back: []; open: [chapter: string]; search: []; find: [Found]; listen: [] }>()
const look = defineModel<ReaderLook>('look', { required: true })
const query = defineModel<string>('query', { required: true })

const tocOpen = ref(false)
const searchOpen = ref(false)
const helperOpen = ref(false)
const lookOpen = ref(false)

// A phone that is turned upright hides these buttons, and a window would hang at nothing, over the header.
const hasButtons = useMediaQuery('(min-width: 48rem)')
watch(hasButtons, () => {
   tocOpen.value = searchOpen.value = helperOpen.value = lookOpen.value = false
})

function find(place: Found): void {
   searchOpen.value = false
   emit('find', place)
}

function openChapter(chapter: string): void {
   tocOpen.value = false
   emit('open', chapter)
}
</script>

<template>
   <!-- On a phone it hangs over the text, as the menu of the app does at the bottom. -->
   <header
      class="flex items-center gap-2 max-md:glass max-md:rounded-full max-md:p-1 md:rounded-b-2xl md:bg-panel md:px-[max(1rem,env(safe-area-inset-left))] md:pt-[calc(env(safe-area-inset-top)+0.5rem)] md:pb-2.5 md:shadow-float"
   >
      <AppIconButton :label="t('reader.toBook')" class="size-11" @click="$emit('back')"><IconChevronLeft /></AppIconButton>
      <div class="min-w-0 flex-1">
         <h1 class="truncate font-semibold">{{ book?.title }}</h1>
         <p class="truncate text-sm opacity-60">{{ authorNames(book?.authors ?? []) }}</p>
      </div>
      <AppIconButton v-if="read" :label="t('reader.search')" class="size-11 md:hidden" @click="$emit('search')"
         ><IconSearch
      /></AppIconButton>
      <!-- A phone has these under the text, near the thumb. -->
      <div class="hidden items-center gap-1 md:flex">
         <ListenButton v-if="book" :book="book" class="mr-2" @listen="$emit('listen')" />
         <AppPopover
            v-if="read && helper.isOn"
            v-model:open="helperOpen"
            :label="t('helper.title')"
            large
            class="z-40 max-h-[min(44rem,var(--reka-popover-content-available-height))] w-104"
         >
            <AppIconButton :label="t('helper.title')" class="data-[state=open]:bg-current/10"><IconSparkles /></AppIconButton>
            <template #content><BookHelper :helper="helper" :read="read" :seen="seen" /></template>
         </AppPopover>
         <AppPopover
            v-if="read"
            v-model:open="searchOpen"
            :label="t('reader.search')"
            large
            class="z-40 max-h-[min(40rem,var(--reka-popover-content-available-height))] w-96"
         >
            <AppIconButton :label="t('reader.search')" class="data-[state=open]:bg-current/10"><IconSearch /></AppIconButton>
            <template #content><BookSearch v-model="query" :read="read" @open="find" /></template>
         </AppPopover>
         <AppPopover
            v-model:open="tocOpen"
            :label="t('reader.contents')"
            large
            class="z-40 max-h-[min(36rem,var(--reka-popover-content-available-height))] w-80"
         >
            <AppIconButton :label="t('reader.contents')" class="data-[state=open]:bg-current/10"><IconList /></AppIconButton>
            <template #content><TocList :items="toc" :current="chapter" @open="openChapter" /></template>
         </AppPopover>
         <!-- Under the list of fonts, which opens from the settings. -->
         <AppPopover v-model:open="lookOpen" :label="t('reader.look')" large class="z-40 w-96">
            <AppIconButton :label="t('reader.look')" class="data-[state=open]:bg-current/10"><IconSettings /></AppIconButton>
            <template #content><LookForm v-model="look" /></template>
         </AppPopover>
         <FullscreenButton />
      </div>
   </header>
</template>
