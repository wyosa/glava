import type { MaybeRefOrGetter } from 'vue'
import type { CardLike } from '~/lib/types'
import { refDebounced, useEventListener, useTimeoutFn } from '@vueuse/core'
import { typeKey } from '~/lib/typing'

const SHOWN_MS = 750
// The grid waits for the end of a word: rebuilt at every letter it only flickers.
const SETTLE_MS = 300
// Longer than the words are shown: whoever looks for the next letter is still at the same word.
const PAUSE_MS = 1500
// A field, a menu and an open window take the keys themselves.
const OWN_KEYS = 'input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog], [role=menu], [role=listbox]'

// A shortcut, a letter that is still being composed and a key somebody has answered already are not typing.
function isTyping(event: KeyboardEvent): boolean {
   const { target, defaultPrevented, isComposing, ctrlKey, metaKey, altKey } = event
   const isTaken = defaultPrevented || isComposing || ctrlKey || metaKey || altKey
   return !isTaken && !(target instanceof Element && target.closest(OWN_KEYS) !== null)
}

// The search on the home page that needs no field: a person just types. The words go into the address, as those of the
// box in the header do, so the server looks for them; the box itself stays empty. An answer is what the server has found
// for the address, and undefined while it is still looking.
export function useTyping(answer: MaybeRefOrGetter<CardLike[] | undefined>) {
   const route = useRoute()
   const words = computed(() => (typeof route.query.search === 'string' ? route.query.search : ''))
   const typed = ref(words.value)
   const settled = refDebounced(typed, () => (typed.value === '' ? 0 : SETTLE_MS))
   const { isPending: isShown, start: show, stop: hide } = useTimeoutFn(() => undefined, SHOWN_MS, { immediate: false })
   const { isPending: goesOn, start: goOn } = useTimeoutFn(() => undefined, PAUSE_MS, { immediate: false })

   watch(settled, (value) => {
      const search = value.trim()
      if (search !== words.value) {
         // One step back leads out of the search, not through every letter of it.
         void navigateTo({ name: 'index', query: search === '' ? {} : { search } }, { replace: words.value !== '' })
      }
   })
   // The address changed by itself, not after the keys: the box in the header, a link or a step back.
   watch(words, (value) => {
      if (value !== settled.value.trim()) {
         typed.value = value
      }
   })

   // Enter often comes before the answer, so it waits for it.
   const isOpening = ref(false)
   const found = computed(() => (typed.value.trim() === words.value ? toValue(answer) : undefined))
   watch([isOpening, found], () => {
      if (!isOpening.value || found.value === undefined) {
         return
      }
      isOpening.value = false
      const [only, ...others] = found.value
      if (only !== undefined && others.length === 0) {
         void navigateTo({ name: 'books-id', params: { id: only.id } })
      }
   })

   function type(next: string): void {
      // Otherwise a space or Enter would press the button that was clicked last.
      if (document.activeElement instanceof HTMLElement) {
         document.activeElement.blur()
      }
      isOpening.value = false
      typed.value = next
      if (next === '') {
         hide()
         return
      }
      show()
      goOn()
   }

   useEventListener(window, 'keydown', (event: KeyboardEvent) => {
      if (!isTyping(event)) {
         return
      }
      if (event.key === 'Enter' && event.target === document.body && typed.value !== '') {
         event.preventDefault()
         isOpening.value = true
         return
      }
      const next = typeKey(typed.value, event.key, goesOn.value)
      if (next !== undefined) {
         event.preventDefault()
         type(next)
      }
   })

   return { typed, isShown }
}
