import type { BookHelper, Exchange } from '~/composables/useBookHelper'
import type { Span } from '~/lib/bookSearch'
import type { Box, Picked } from '~/lib/bookSelection'

interface View {
   boxOf: (span: Span) => Box | undefined
   markAsked: (span: Span | undefined) => void
   dropSelection: () => void
}

// usePicked follows the words a person has selected in the book: first a menu stands at them, then the talk about them.
export function usePicked(view: () => View | null | undefined, helper: BookHelper) {
   const picked = shallowRef<Picked>()
   const box = shallowRef<Box>()
   const isTalking = ref(false)
   const own = ref<number[]>([])
   const talk = computed<Exchange[]>(() => helper.exchanges.filter(({ id }) => own.value.includes(id)))

   function forget(): void {
      picked.value = undefined
      isTalking.value = false
      own.value = []
      view()?.markAsked(undefined)
   }

   function close(): void {
      forget()
      view()?.dropSelection()
   }

   // The text moves under the menu, and words that leave the screen take it along. A window with an answer stays to be read.
   function follow(): void {
      if (picked.value !== undefined) {
         const now = view()?.boxOf(picked.value.span)
         if (now !== undefined) {
            box.value = now
         } else if (!isTalking.value) {
            close()
         }
      }
   }

   function onSelect(next: Picked | undefined): void {
      if (next !== undefined) {
         forget()
         picked.value = next
         follow()
      } else if (!isTalking.value) {
         picked.value = undefined
      }
   }

   // The selection gives way to a mark: a phone shows a menu of its own as long as anything is selected.
   function begin(): void {
      isTalking.value = true
      view()?.markAsked(picked.value?.span)
      view()?.dropSelection()
   }

   function explain(): void {
      if (picked.value !== undefined) {
         begin()
         own.value = [helper.explain(picked.value)]
      }
   }

   function ask(question: string): void {
      own.value = [...own.value, helper.ask(question, { about: picked.value, turns: talk.value })]
   }

   return reactive({ picked, box, isTalking, talk, close, follow, onSelect, begin, explain, ask })
}

export type PickedWords = ReturnType<typeof usePicked>
