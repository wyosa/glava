import type { Anchor, Book, FixedLayout, PageMove, Paginator } from 'foliate-js/view.js'

// keepPlace holds the place in the text for as long as nobody turns the pages.
//
// foliate takes the top of the page for the new place after every touch, one that has turned nothing too. When the phone is
// turned, the page it has then begins earlier, so each turn of the phone with a tap after it would move the book back by a
// page. And a page that is still on its way while the phone is being turned stops where it would have stopped before:
// between two others.
export function keepPlace(paginator: Paginator, onSwipe: () => void): void {
   let anchor: Anchor = 0
   let shown = ''
   let layouts = 0
   // How many layouts there were when the page began to turn.
   let begun: number | undefined
   let isPuttingBack = false

   const render = paginator.render.bind(paginator)
   paginator.render = () => {
      layouts += 1
      render()
   }
   const snap = paginator.snap.bind(paginator)
   paginator.snap = (vx, vy) => {
      begun ??= layouts
      snap(vx, vy)
   }
   for (const way of ['prev', 'next'] as const) {
      const go = paginator[way].bind(paginator)
      paginator[way] = async () => {
         begun ??= layouts
         await go()
         // At the ends of the book nothing has moved, and nothing was told.
         begun = undefined
      }
   }
   const scrollToAnchor = paginator.scrollToAnchor.bind(paginator)
   paginator.scrollToAnchor = async (to, isSelected) => {
      anchor = to
      await scrollToAnchor(to, isSelected)
   }

   function putBack(): void {
      isPuttingBack = true
      void scrollToAnchor(anchor)
      isPuttingBack = false
   }

   // onTurn tells whether the pages have come to a new place.
   function onTurn({ reason, range }: PageMove, isNew: boolean): boolean {
      const isOvertaken = begun !== undefined && begun !== layouts
      begun = undefined
      if (isOvertaken || !isNew) {
         putBack()
         return false
      }
      if (reason === 'snap') {
         onSwipe()
      }
      // The empty page between two sections is not a place: the next section comes in a moment.
      const isPlace = paginator.page >= 1 && paginator.page <= paginator.pages - 2
      if (isPlace) {
         anchor = range
      }
      return isPlace
   }

   paginator.addEventListener(
      'relocate',
      (event) => {
         const move = (event as CustomEvent<PageMove>).detail
         const now = `${move.index}:${paginator.page}`
         const isNew = now !== shown
         const isTurn = move.reason === 'snap' || move.reason === 'page'
         if (isPuttingBack || (isTurn && !onTurn(move, isNew))) {
            event.stopImmediatePropagation()
         }
         shown = `${move.index}:${paginator.page}`
      },
      { capture: true },
   )
}

// keepSide tells foliate which of two pictures it has come to. Within an open pair it shows the other one and goes on taking
// itself for the first: the number stays, and the first one is back as soon as the phone is turned.
export function keepSide(comic: FixedLayout, { sections }: Book): void {
   const goToSpread = comic.goToSpread.bind(comic)
   comic.goToSpread = async (spread, side, reason) => {
      const section = comic.getContents().length > 0 ? sections[comic.index] : undefined
      const now = section && comic.getSpreadOf(section)
      if (now?.index !== spread) {
         return goToSpread(spread, side, reason)
      }
      // The number of the open pair would change nothing, and an object is equal to no number: the pair is opened anew.
      return now.side === side ? undefined : goToSpread(new Object(spread) as number, side, reason)
   }
}
