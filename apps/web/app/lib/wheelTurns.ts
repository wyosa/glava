// What a wheel says, all in milliseconds and pixels.
interface Push {
   deltaX: number
   deltaY: number
   // Of one clock for all the frames of a book.
   time: number
}

// A new push begins after this long without a word.
const QUIET = 150
// The slowest step of a mouse, which comes alone; a touchpad begins with less.
const STEP = 4
const ENOUGH = 20
// A wheel that is rolled on and on turns a page each time this has passed.
const AGAIN = 500
const FADED = 0.8

// wheelTurns makes turns of what a wheel says: one for a push. A mouse sends a few steps, but a touchpad goes on for a
// second after the fingers have left it, and only its fading tells that from a wheel that is still being rolled.
export function wheelTurns(): (push: Push) => 'back' | 'on' | undefined {
   let last = -Infinity
   let sum = 0
   let isTurned = false
   // How far the wheel has gone since the last look at it, and how far before that.
   let lookedAt = 0
   let passed = 0
   let before = Infinity

   return ({ deltaX, deltaY, time }) => {
      // To the sides the browser goes back and forth between its pages.
      if (deltaY === 0 || Math.abs(deltaX) > Math.abs(deltaY)) {
         return undefined
      }
      const isNew = time - last > QUIET || sum * deltaY < 0
      last = time
      sum = isNew ? deltaY : sum + deltaY
      isTurned &&= !isNew
      const way = deltaY < 0 ? 'back' : 'on'
      if (!isTurned) {
         isTurned = Math.abs(sum) >= (isNew ? STEP : ENOUGH)
         lookedAt = time
         passed = 0
         before = Infinity
         return isTurned ? way : undefined
      }
      passed += Math.abs(deltaY)
      if (time - lookedAt < AGAIN) {
         return undefined
      }
      const isRolled = passed >= before * FADED
      lookedAt = time
      before = passed
      passed = 0
      return isRolled ? way : undefined
   }
}
