import type { MaybeRefOrGetter } from 'vue'
import type { CardLike } from '~/lib/types'
import { useEventListener, useTimeoutFn } from '@vueuse/core'
import { fitting, typeKey } from '~/lib/typing'

const SHOWN_MS = 1500
// A field, a menu and an open window take the keys themselves.
const OWN_KEYS = 'input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog], [role=menu], [role=listbox]'

// A shortcut, a letter that is still being composed and a key somebody has answered already are not typing.
function isTyping(event: KeyboardEvent): boolean {
   const { target, defaultPrevented, isComposing, ctrlKey, metaKey, altKey } = event
   const isTaken = defaultPrevented || isComposing || ctrlKey || metaKey || altKey
   return !isTaken && !(target instanceof Element && target.closest(OWN_KEYS) !== null)
}

// The search over a grid of books that needs no field: a person just types. The words stay on the screen for a moment,
// and what they found stays until Escape or a click past the books.
export function useTyping(books: MaybeRefOrGetter<CardLike[] | undefined>) {
   const typed = ref('')
   const { isPending: isShown, start, stop } = useTimeoutFn(() => undefined, SHOWN_MS, { immediate: false })
   const found = computed(() => (typed.value === '' ? undefined : fitting(toValue(books) ?? [], typed.value)))

   function clear(): void {
      typed.value = ''
      stop()
   }

   function show(words: string): void {
      // Otherwise a space or Enter would press the button that was clicked last.
      if (document.activeElement instanceof HTMLElement) {
         document.activeElement.blur()
      }
      if (words === '') {
         clear()
         return
      }
      typed.value = words
      start()
   }

   useEventListener(window, 'keydown', (event: KeyboardEvent) => {
      if (!isTyping(event)) {
         return
      }
      const [first] = found.value ?? []
      if (event.key === 'Enter' && event.target === document.body && found.value?.size === 1 && first !== undefined) {
         event.preventDefault()
         void navigateTo({ name: 'books-id', params: { id: first } })
         return
      }
      const words = typeKey(typed.value, event.key, isShown.value)
      if (words !== undefined) {
         event.preventDefault()
         show(words)
      }
   })

   // A dim book takes no clicks, so a click on it comes here too.
   useEventListener(document, 'click', ({ target }: MouseEvent) => {
      if (typed.value !== '' && target instanceof Element && target.closest('a, button, input') === null) {
         clear()
      }
   })

   return { typed, isShown, found, clear }
}
