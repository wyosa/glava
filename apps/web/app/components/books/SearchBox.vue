<script setup lang="ts">
import { IconSearch, IconX } from '@tabler/icons-vue'
import { onClickOutside, refDebounced } from '@vueuse/core'
import { plain } from '#shared/books'
import BookRow from '~/components/books/BookRow.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useBookList } from '~/composables/useBooks'
import { numberText } from '~/lib/format'
import { t } from '~/lib/i18n'

const SHOWN = 6

const route = useRoute()
const query = ref('')
const isOpen = ref(false)
// The row chosen with the arrows; the focus itself stays in the field.
const active = ref(-1)
const form = useTemplateRef('form')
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
const shown = computed(() => (showsList.value ? (books.value?.slice(0, SHOWN) ?? []) : []))

watch([shown, query], () => {
   active.value = -1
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
   const places = shown.value.length + 1
   active.value = ((active.value + 1 + step + places) % places) - 1
}

// Enter opens the chosen row or the book named exactly so; without one it shows everything found in the grid.
async function submit(): Promise<void> {
   const words = plain(query.value)
   const exact = settled.value === query.value ? books.value?.filter((book) => plain(book.title) === words) : []
   const book = shown.value[active.value] ?? (words !== '' && exact?.length === 1 ? exact[0] : undefined)
   if (book === undefined) {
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
         <div class="flex h-11 items-center gap-2 pr-1.5 pl-3 md:h-10">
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
               :aria-activedescendant="active >= 0 ? `${listId}-${active}` : undefined"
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
         <div v-else-if="showsList" class="px-1.5 pb-1.5">
            <div :id="listId" role="listbox" :aria-label="t('home.found')">
               <NuxtLink
                  v-for="(book, index) in shown"
                  :id="`${listId}-${index}`"
                  :key="book.id"
                  :to="{ name: 'books-id', params: { id: book.id } }"
                  role="option"
                  :aria-selected="index === active"
                  class="block rounded-2xl p-1.5 hover:bg-surface aria-selected:bg-soft md:rounded-lg"
                  @click="isOpen = false"
               >
                  <BookRow :book="book" />
               </NuxtLink>
            </div>
            <button
               v-if="total && total > SHOWN"
               type="button"
               class="h-11 w-full rounded-2xl pr-2 pl-16.5 text-left text-[15px] font-medium text-primary hover:bg-surface md:rounded-lg"
               @click="showAll"
            >
               {{ t('common.showAllCount', { n: numberText(total) }) }}
            </button>
            <p v-if="books?.length === 0 && !isPlaceholderData" class="py-2 pr-2 pl-8.5 text-muted">
               {{ t('common.nothingFound') }}
            </p>
         </div>
      </div>
   </form>
</template>
