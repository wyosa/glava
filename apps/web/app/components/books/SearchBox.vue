<script setup lang="ts">
import { IconSearch, IconX } from '@tabler/icons-vue'
import { onClickOutside, refDebounced } from '@vueuse/core'
import { plain } from '#shared/books'
import BookRow from '~/components/books/BookRow.vue'
import AppAvatar from '~/components/ui/AppAvatar.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useAuthors, useBookList } from '~/composables/useBooks'
import { count, numberText } from '~/lib/format'
import { t } from '~/lib/i18n'
import { startingWith } from '~/lib/matching'

// The list has opened or is about to show other rows. In the page of a phone it does not scroll by itself: the page does.
const emit = defineEmits<{ list: [] }>()

const BOOKS = 6
const AUTHORS = 3
// The row between the books and the authors that leads to the grid. The others go by the id of what they show.
const ALL = 'all'

const route = useRoute()
const query = ref('')
const isOpen = ref(false)
// The row chosen with the arrows; the focus itself stays in the field.
const active = ref<string>()
const form = useTemplateRef('form')
const list = useTemplateRef<HTMLElement>('list')
const listId = useId()

// The box holds only what a person has typed in it, never the words of the address or of the typing over the grid.
// Once the grid shows anything but the search sent from here, the words here are old.
let sent: string | undefined
watch(
   () => route.query.search,
   (search) => {
      if (search !== sent) {
         query.value = ''
      }
   },
)

const settled = refDebounced(query, 180)
const { books, total, error, refetch, isPlaceholderData } = useBookList(
   () => ({ search: settled.value }),
   () => isOpen.value && settled.value.trim() !== '',
)
const showsList = computed(() => isOpen.value && query.value.trim() !== '' && (books.value !== undefined || error.value !== null))
const shown = computed(() => (showsList.value ? (books.value?.slice(0, BOOKS) ?? []) : []))
const hasMore = computed(() => showsList.value && (total.value ?? 0) > BOOKS)

const { data: people } = useAuthors(isOpen)
type Author = NonNullable<typeof people.value>[number]
// Without those who only translate or read aloud: the search does not find books by them either. While the next books load,
// the names stay with the ones before, or the list would jump twice.
const authors = computed((before?: Author[]): Author[] =>
   isPlaceholderData.value
      ? (before ?? [])
      : startingWith(people.value ?? [], settled.value)
           .filter(({ written }) => written > 0)
           .slice(0, AUTHORS),
)

// What the arrows go through, from top to bottom.
const rows = computed(() =>
   showsList.value
      ? [...shown.value.map(({ id }) => id), ...(hasMore.value ? [ALL] : []), ...authors.value.map(({ id }) => id)]
      : [],
)
const idOf = (id: string) => `${listId}-${id}`
const row = 'rounded-2xl hover:bg-surface aria-selected:bg-soft md:rounded-lg'

watch([rows, query], () => {
   active.value = undefined
})
watch(query, () => list.value?.scrollTo(0, 0))
// Not at every letter: Safari moves the page to the cursor right after it, and the last one wins.
watch([showsList, settled], () => {
   if (showsList.value) {
      emit('list')
   }
})

onClickOutside(form, () => {
   isOpen.value = false
})

// Tab leads out of the box. Safari names no target when a row is pressed, and that is not leaving.
function leave({ currentTarget, relatedTarget }: FocusEvent): void {
   if (currentTarget instanceof Node && relatedTarget instanceof Node && !currentTarget.contains(relatedTarget)) {
      isOpen.value = false
   }
}

// One step past either end is the field itself, with no row chosen.
function move(step: 1 | -1): void {
   isOpen.value = true
   const places = rows.value.length + 1
   const place = active.value === undefined ? 0 : rows.value.indexOf(active.value) + 1
   active.value = rows.value[((place + step + places) % places) - 1]
   if (active.value !== undefined) {
      document.getElementById(idOf(active.value))?.scrollIntoView({ block: 'nearest' })
   }
}

// Enter opens the chosen row or the book named exactly so; without one it shows everything found in the grid.
async function submit(): Promise<void> {
   const author = authors.value.find(({ id }) => id === active.value)
   if (author !== undefined) {
      isOpen.value = false
      await navigateTo({ name: 'authors-id', params: { id: author.id } })
      return
   }
   const words = plain(query.value)
   const exact = settled.value === query.value ? books.value?.filter((book) => plain(book.title) === words) : []
   const named = words !== '' && exact?.length === 1 ? exact[0] : undefined
   const book = shown.value.find(({ id }) => id === active.value) ?? named
   if (book === undefined || active.value === ALL) {
      await showAll()
      return
   }
   isOpen.value = false
   await navigateTo({ name: 'books-id', params: { id: book.id } })
}

async function showAll(): Promise<void> {
   const words = query.value.trim()
   sent = words
   isOpen.value = false
   await navigateTo({ name: 'index', query: words === '' ? {} : { search: words } })
}

async function clear(): Promise<void> {
   query.value = ''
   // A genre, an author or a search that came from elsewhere stays in the grid.
   if (route.name === 'index' && route.query.search !== undefined && route.query.search === sent) {
      await navigateTo({ name: 'index' })
   }
}
</script>

<template>
   <form
      ref="form"
      role="search"
      class="relative h-11 md:h-10"
      @submit.prevent="submit"
      @focusout="leave"
      @keydown.esc="isOpen = false"
   >
      <!-- The field and the list are one card: it grows down over the page while the form keeps its height. -->
      <div
         class="group absolute inset-x-0 top-0 overflow-hidden rounded-3xl transition-[background-color,box-shadow] duration-300 ease-in-out focus-within:bg-panel md:rounded-xl"
         :class="showsList ? 'z-40 bg-panel shadow-float' : 'bg-surface focus-within:shadow-field'"
      >
         <div class="flex h-11 items-center gap-3 pr-1.5 pl-3 md:h-10">
            <IconSearch
               class="size-5 shrink-0 text-muted transition-colors duration-300 ease-in-out group-focus-within:text-primary"
            />
            <input
               v-model="query"
               type="search"
               enterkeyhint="search"
               :placeholder="t('home.searchHint')"
               autocomplete="off"
               role="combobox"
               :aria-label="t('home.search')"
               aria-autocomplete="list"
               :aria-expanded="showsList"
               :aria-controls="listId"
               :aria-activedescendant="active === undefined ? undefined : idOf(active)"
               class="h-full min-w-0 flex-1 bg-transparent text-ellipsis outline-none [&::-webkit-search-cancel-button]:hidden"
               @focus="isOpen = true"
               @input="isOpen = true"
               @keydown.down.prevent="move(1)"
               @keydown.up.prevent="move(-1)"
            />
            <button
               v-if="query"
               type="button"
               class="grid size-10 place-items-center text-muted"
               :aria-label="t('common.clear')"
               @click="clear"
            >
               <IconX class="size-5" />
            </button>
         </div>
         <AppLoading v-if="showsList && !books" :error="error" class="py-6" @retry="refetch()" />
         <!-- In the header the list stays on the screen with the field, so on a low screen it scrolls by itself. -->
         <div
            v-else-if="showsList"
            ref="list"
            class="overscroll-contain px-1.5 pb-1.5 md:max-h-[calc(100dvh-4.5rem)] md:overflow-y-auto"
         >
            <div :id="listId" role="listbox" :aria-label="t('home.found')">
               <div v-if="shown.length > 0" role="group" :aria-label="t('words.books')">
                  <NuxtLink
                     v-for="book in shown"
                     :id="idOf(book.id)"
                     :key="book.id"
                     :to="{ name: 'books-id', params: { id: book.id } }"
                     role="option"
                     :aria-selected="book.id === active"
                     :class="row"
                     class="block p-1.5"
                     @click="isOpen = false"
                  >
                     <BookRow :book="book" />
                  </NuxtLink>
                  <button
                     v-if="hasMore"
                     :id="idOf(ALL)"
                     type="button"
                     role="option"
                     :aria-selected="active === ALL"
                     :class="row"
                     class="h-11 w-full pr-2 pl-16.5 text-left text-[15px] font-medium text-primary"
                     @click="showAll"
                  >
                     {{ t('common.showAllCount', { n: numberText(total ?? 0) }) }}
                  </button>
               </div>
               <div v-if="authors.length > 0" role="group" :aria-label="t('words.authors')">
                  <NuxtLink
                     v-for="author in authors"
                     :id="idOf(author.id)"
                     :key="author.id"
                     :to="{ name: 'authors-id', params: { id: author.id } }"
                     role="option"
                     :aria-selected="author.id === active"
                     :class="row"
                     class="flex items-center gap-3 p-1.5"
                     @click="isOpen = false"
                  >
                     <AppAvatar :name="author.name" :image="author.photo" class="size-12 in-aria-selected:bg-panel" />
                     <span class="min-w-0 flex-1">
                        <span class="block truncate text-[15px] leading-5 font-medium">{{ author.name }}</span>
                        <span class="block truncate text-sm text-muted">{{ count(author.written, 'count.books') }}</span>
                     </span>
                  </NuxtLink>
               </div>
            </div>
            <p v-if="rows.length === 0 && !isPlaceholderData" class="py-2 pr-2 pl-9.5 text-muted">
               {{ t('common.nothingFound') }}
            </p>
         </div>
      </div>
   </form>
</template>
