// toTop shows a page from its very top. On an iPhone the page begins under the clock, and while less than the height of the
// clock is scrolled away, Safari takes (0, 0) for the place where the page already is and does not move it. It obeys a place
// over the top and stops at the edge, but a page that is just being laid out turns such a place into (0, 0) again. So the page
// goes almost to the top at once, and the rest follows when that is on the screen: of two places in one frame only the last one
// counts. scrollY cannot tell whether all this is needed: it may be 0 already while the screen has not moved.
export function toTop(): void {
   // Only Safari of an iPhone and an iPad has it, in a tab too.
   if (!('standalone' in navigator)) {
      window.scrollTo(0, 0)
      return
   }
   window.scrollTo(0, 1)
   requestAnimationFrame(() => {
      requestAnimationFrame(() => {
         window.scrollTo(0, -1)
      })
   })
}
