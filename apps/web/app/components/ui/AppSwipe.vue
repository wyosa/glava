<script setup lang="ts" generic="Value extends string">
import { until, useEventListener, usePreferredReducedMotion } from '@vueuse/core'
import { toTop } from '~/lib/scroll'
import { isAcross, swipeStep } from '~/lib/swipe'

// What the words of AppTitleRow open. On a touch screen a swipe to a side opens the neighbour, and the page follows the finger.
// While the open one is not among the values, as on a page deeper in a section, nothing moves.
const { values, open } = defineProps<{ values: Value[]; open: Value | undefined }>()
const emit = defineEmits<{ turn: [Value] }>()

// From here the browser itself goes back and forth between its pages.
const EDGE = 20
// A page that does not come, as without a connection, gives its place back to the old one.
const PATIENCE = 2000

const area = useTemplateRef<HTMLElement>('area')
const motion = usePreferredReducedMotion()
let touch: AbortController | undefined
let gliding: Animation | undefined
let isTurning = false

function neighbour(step: number): Value | undefined {
   const at = values.findIndex((value) => value === open)
   return at === -1 ? undefined : values[at + step]
}

// Without the class the browser takes a move to a side for scrolling and tells nothing more about the finger.
useHead({ htmlAttrs: { class: () => (open === undefined ? '' : 'touch-pan-y touch-pinch-zoom') } })

// A short page does not reach the bottom of the screen, and the emptiness under it can be swiped too: it belongs to what lies
// around the page. Windows, the player and the bars stand beside it, and under an open menu only the document itself is touched.
function isHere(target: Element): boolean {
   const isPage = area.value?.contains(target) === true || target.contains(area.value)
   // In the field where the person types, the finger moves the cursor.
   return isPage && target !== document.documentElement && !target.matches('input:focus')
}

async function glide(from: number, to: number, options: KeyframeAnimationOptions): Promise<void> {
   if (!area.value) {
      return
   }
   area.value.style.translate = to === 0 ? '' : `${to}px`
   if (motion.value !== 'reduce') {
      gliding = area.value.animate({ translate: [`${from}px`, `${to}px`] }, options)
      await gliding.finished
   }
}
const settle = async (from: number) => glide(from, 0, { duration: 250, easing: 'ease-out' })

async function turn(from: number, step: -1 | 1, value: Value): Promise<void> {
   const away = step * window.innerWidth
   isTurning = true
   await glide(from, -away, { duration: 150, easing: 'linear' })
   emit('turn', value)
   await until(() => open).toBe(value, { timeout: PATIENCE, flush: 'post' })
   toTop()
   isTurning = false
   await settle(away)
}

function canSwipe(target: EventTarget | null, { clientX }: Touch): boolean {
   const isAtEdge = clientX < EDGE || clientX > window.innerWidth - EDGE
   // A page that is zoomed in moves to the sides by itself.
   const isZoomed = (window.visualViewport?.scale ?? 1) > 1
   return open !== undefined && !isTurning && !isAtEdge && !isZoomed && target instanceof Element && isHere(target)
}

function press({ target, touches, timeStamp }: TouchEvent): void {
   const [first] = touches
   // The second finger of a pinch takes the swipe back.
   touch?.abort()
   if (!target || !first || touches.length > 1 || !canSwipe(target, first)) {
      return
   }

   let start = { x: first.clientX, y: first.clientY }
   let isFollowing = false
   let dx = 0
   const controller = new AbortController()
   const { signal } = controller
   touch = controller
   signal.addEventListener('abort', () => {
      if (dx !== 0) {
         void settle(dx)
      }
   })
   const follow = ({ touches: [now] }: TouchEvent) => {
      if (!now) {
         return
      }
      const way = { dx: now.clientX - start.x, dy: now.clientY - start.y }
      if (!isFollowing) {
         const across = isAcross(way)
         if (across === false) {
            controller.abort()
         }
         if (across !== true) {
            return
         }
         isFollowing = true
         gliding?.finish()
         // The page starts from under the finger and does not jump to it.
         start = { x: now.clientX, y: now.clientY }
         return
      }
      // Past the last one the page only gives a little.
      dx = neighbour(way.dx < 0 ? 1 : -1) === undefined ? way.dx / 4 : way.dx
      if (area.value && motion.value !== 'reduce') {
         area.value.style.translate = `${dx}px`
      }
   }
   const leave = ({ timeStamp: now }: TouchEvent) => {
      const step = swipeStep(dx, now - timeStamp)
      const value = step === 0 ? undefined : neighbour(step)
      if (step !== 0 && value !== undefined) {
         const from = dx
         dx = 0
         void turn(from, step, value)
      }
      controller.abort()
   }
   // On the touched element itself: when a list comes in its place, the finger still tells only that element of its moves.
   target.addEventListener('touchmove', follow as EventListener, { passive: true, signal })
   target.addEventListener('touchend', leave as EventListener, { signal })
   target.addEventListener('touchcancel', () => controller.abort(), { signal })
}
useEventListener(document, 'touchstart', press, { passive: true })
onBeforeUnmount(() => touch?.abort())
</script>

<!-- It reaches the edges of the screen and cuts there what glides away, or the whole page would scroll to the side. -->
<template>
   <div class="-mx-4 overflow-x-clip px-4 md:-mx-6 md:px-6">
      <div ref="area"><slot /></div>
   </div>
</template>
