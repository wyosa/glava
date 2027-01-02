// How far a finger has gone since it touched the screen, in pixels.
interface Way {
   dx: number
   dy: number
}

// A finger that taps slips a little too.
const SLIP = 10
// This far is a swipe at any speed.
const ENOUGH = 80
// A flick is shorter but quick, in pixels per millisecond.
const FLICK = 30
const QUICK = 0.35

// isAcross tells whether the finger goes to a side or scrolls the page, and nothing while it is too early to tell.
export function isAcross({ dx, dy }: Way): boolean | undefined {
   return Math.hypot(dx, dy) < SLIP ? undefined : Math.abs(dx) > 1.5 * Math.abs(dy)
}

// swipeStep tells where a finger that has left the screen after time milliseconds leads: to the next one, to the one before or
// nowhere. The next one lies on the right, so the finger pulls it to the left.
export function swipeStep(dx: number, time: number): -1 | 0 | 1 {
   const way = Math.abs(dx)
   const isSwipe = way >= ENOUGH || (way >= FLICK && way / time >= QUICK)
   if (!isSwipe) {
      return 0
   }
   return dx < 0 ? 1 : -1
}
