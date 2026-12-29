// A chapter is one long page, and a person goes on past its edge by scrolling where nothing is left to scroll. The
// movement has to begin at the edge: one that has only come there is still reading this chapter.
const FAR = 60
const WHEEL_FAR = 40
// The wheel says nothing about its end, and a trackpad runs on by itself, so only a silence divides two movements.
const PAUSE = 120
const LINE = 16

export interface Edges {
   isStart: boolean
   isEnd: boolean
}

// The parts of WheelEvent and Touch that matter here.
interface Wheel {
   deltaX: number
   deltaY: number
   deltaMode: number
   ctrlKey: boolean
}

interface Finger {
   screenX: number
   screenY: number
}

// watchPull calls go when a person pulls past an edge. No edges mean that the book is not scrolled now.
export function watchPull(edges: () => Edges | undefined, go: (isBack: boolean) => void) {
   // Where the movement began, until it is spent.
   let from: Edges | undefined
   let wheeledAt = -Infinity
   let pulled = 0
   let finger: Finger | undefined
   const isAtEdge = (isBack: boolean) => (isBack ? from?.isStart : from?.isEnd) === true

   return {
      wheel({ deltaX, deltaY, deltaMode, ctrlKey }: Wheel, now = performance.now()): void {
         // With ctrl it is a zoom: a trackpad sends its pinch this way.
         if (ctrlKey || Math.abs(deltaX) >= Math.abs(deltaY)) {
            return
         }
         if (now - wheeledAt > PAUSE) {
            from = edges()
         }
         wheeledAt = now
         const isBack = deltaY < 0
         if (!isAtEdge(isBack)) {
            from = undefined
            pulled = 0
            return
         }
         // A slow wheel of a mouse moves by a few pixels at a time, so at the edge its movements add up.
         pulled = (pulled < 0 === isBack ? pulled : 0) + (deltaMode === 0 ? deltaY : deltaY * LINE)
         if (Math.abs(pulled) >= WHEEL_FAR) {
            // One movement opens one chapter at most.
            from = undefined
            pulled = 0
            go(isBack)
         }
      },
      touchStart(touches: ArrayLike<Finger>): void {
         finger = touches.length === 1 ? touches[0] : undefined
         from = edges()
      },
      // The chapter changes when the finger is up: the frame it touches goes away with the old one.
      touchEnd(last: Finger | undefined): void {
         if (finger !== undefined && last !== undefined) {
            const distance = finger.screenY - last.screenY
            const isFar = Math.abs(distance) >= FAR && Math.abs(distance) > Math.abs(finger.screenX - last.screenX)
            if (isFar && isAtEdge(distance < 0)) {
               go(distance < 0)
            }
         }
         finger = undefined
         from = undefined
      },
   }
}
