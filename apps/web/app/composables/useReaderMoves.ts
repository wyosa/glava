import type { MaybeRefOrGetter } from 'vue'
import type { TextPlace } from '#shared/links'
import type { BookPages, Place } from '~/lib/bookPages'
import type { Span } from '~/lib/bookSearch'
import type { Book } from '~/lib/types'
import { usePlayer } from '~/composables/usePlayer'
import { useVoice } from '~/composables/useVoice'
import { pageText, screenOf } from '~/lib/bookPages'

interface View {
   goTo: (target: string) => Promise<unknown>
   goToPlace: (place: TextPlace) => Promise<unknown>
   goToWord: (span: Span) => Promise<unknown>
   goToScreen: (screen: number) => Promise<unknown>
   unmark: () => void
}

// After this many screens at the new place the person reads there, and the way back is of no use.
const SETTLED = 5

// useReaderMoves takes the reader to other places of the book. The person jumps and gets a way back; the voice, while it
// reads this book, turns the pages after itself.
export function useReaderMoves(
   view: () => View | null | undefined,
   { book, textId }: { book: MaybeRefOrGetter<Book | undefined>; textId: MaybeRefOrGetter<string | undefined> },
   save: (cfi: string, percent: number, place?: TextPlace) => void,
) {
   const player = usePlayer()
   const pages = shallowRef<BookPages>()
   const place = shallowRef<Place>()
   const screen = computed(() => (pages.value && place.value ? screenOf(pages.value, place.value) : 0))
   let landed = 0
   // Who moves the text now. A look at a note or at a found word is not the place in the book until the person reads on
   // from there.
   let mover: 'person' | 'look' | 'voice' | undefined
   let moves = 0

   async function move(by: NonNullable<typeof mover>, go: (view: View) => Promise<unknown>): Promise<void> {
      const now = view()
      if (now) {
         mover = by
         moves += 1
         const turn = moves
         try {
            await go(now)
         } finally {
            // Another move may have begun meanwhile, and the text is in its hands.
            if (turn === moves) {
               mover = undefined
            }
         }
      }
   }

   // Where the person has jumped from, the last place last.
   const returns = shallowRef<{ cfi: string; page: string }[]>([])

   const pageNow = () => (pages.value?.isExact ? pageText(pages.value, screen.value) : '')

   async function leave(by: 'person' | 'look', go: (view: View) => Promise<unknown>): Promise<void> {
      const from = { cfi: place.value?.cfi ?? '', page: pageNow() }
      const last = returns.value.at(-1)
      view()?.unmark()
      await move(by, go)
      landed = screen.value
      // A note has a link of its own that leads back to the text.
      if (last !== undefined && last.page !== '' && last.page === pageNow()) {
         returns.value = returns.value.slice(0, -1)
      } else if (from.cfi !== '' && from.cfi !== place.value?.cfi) {
         returns.value = [...returns.value, from]
      }
   }
   const goTo = async (target: string) => leave('person', async (now) => now.goTo(target))
   const goToScreen = async (to: number) => leave('person', async (now) => now.goToScreen(to))
   const lookAt = async (target: string) => leave('look', async (now) => now.goTo(target))
   const lookAtWord = async (span: Span) => leave('look', async (now) => now.goToWord(span))

   async function goBack(): Promise<void> {
      const last = returns.value.at(-1)
      if (last !== undefined) {
         view()?.unmark()
         await move('person', async (now) => now.goTo(last.cfi))
         returns.value = returns.value.slice(0, -1)
         landed = screen.value
      }
   }
   const stay = () => {
      returns.value = []
   }
   watch([screen, pages], ([now, counted], [, countedBefore]) => {
      if (counted !== countedBefore) {
         // The same place has another number now.
         landed = now
      } else if (mover === undefined && Math.abs(now - landed) > SETTLED) {
         stay()
      }
   })

   const { phrase, isLast } = useVoice(book, textId)
   const plays = computed(() => player.isPlaying && phrase.value !== undefined)
   const isVoiceShown = computed(() => {
      const now = phrase.value
      const shown = place.value?.letters.find(({ section }) => section === now?.section)
      return now !== undefined && shown !== undefined && now.from < shown.to && now.to > shown.from
   })
   // Who has turned to another page looks there in peace, until the voice comes to that page or they go back to it.
   const isAway = ref(false)
   watch([plays, isVoiceShown], ([playsNow, isShown], [playedBefore]) => {
      if (isShown || playsNow !== playedBefore) {
         isAway.value = false
      }
   })

   async function goToVoice(): Promise<void> {
      const now = phrase.value
      if (now !== undefined) {
         isAway.value = false
         await move('voice', async (reader) => reader.goToPlace({ section: now.section, at: now.from }))
      }
   }
   watch([phrase, isVoiceShown, isAway], () => {
      const isLost = phrase.value !== undefined && place.value !== undefined && !isVoiceShown.value
      if (isLost && isLast.value && !isAway.value && mover === undefined) {
         void goToVoice()
      }
   })

   let isLooking = false
   function keep({ cfi, fraction, letters: [upper] }: Place): void {
      isLooking = false
      save(cfi, fraction, upper && { section: upper.section, at: Math.min(1, upper.from) })
   }

   function onRelocate(next: Place): void {
      place.value = next
      if (next.isLayout || mover === 'voice') {
         return
      }
      if (plays.value) {
         // The place is where the voice is, and the page is only a look aside.
         isAway.value = !isVoiceShown.value
      } else if (mover === 'look') {
         isLooking = true
      } else {
         keep(next)
      }
   }

   // settle makes the page a person listens from their place, though they have come to it only to look.
   function settle(): void {
      if (isLooking && place.value !== undefined) {
         keep(place.value)
      }
      stay()
   }

   return {
      pages,
      place,
      screen,
      returns,
      goTo,
      goToScreen,
      lookAt,
      lookAtWord,
      goBack,
      stay,
      settle,
      isAway: computed(() => plays.value && isAway.value),
      goToVoice,
      onRelocate,
   }
}
