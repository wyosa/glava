import type { Edges } from '../app/lib/pull'
import { describe, expect, test } from 'bun:test'
import { watchPull } from '../app/lib/pull'

const middle = { isStart: false, isEnd: false }
const end = { isStart: false, isEnd: true }
const start = { isStart: true, isEnd: false }
const whole = { isStart: true, isEnd: true }

function open(at: Edges | undefined) {
   const turns: string[] = []
   const state = { at }
   const pull = watchPull(
      () => state.at,
      (isBack) => turns.push(isBack ? 'back' : 'on'),
   )
   const wheel = (deltaY: number, now: number, more = {}) => {
      pull.wheel({ deltaX: 0, deltaY, deltaMode: 0, ctrlKey: false, ...more }, now)
   }
   const swipe = (up: number, aside = 0) => {
      pull.touchStart([{ screenX: 100, screenY: 500 }])
      pull.touchEnd({ screenX: 100 + aside, screenY: 500 - up })
   }
   return { turns, state, wheel, swipe }
}

describe('scrolling past the edge of a chapter', () => {
   test('the wheel opens the next chapter only when it starts at the end', () => {
      const { turns, state, wheel } = open(middle)
      wheel(100, 0)
      state.at = end
      // The trackpad is still running on.
      wheel(100, 50)
      wheel(100, 100)
      expect(turns).toEqual([])
      wheel(100, 500)
      expect(turns).toEqual(['on'])
   })

   test('one long movement opens one chapter', () => {
      const { turns, wheel } = open(whole)
      for (let now = 0; now < 1000; now += 16) {
         wheel(30, now)
      }
      expect(turns).toEqual(['on'])
      wheel(-100, 2000)
      expect(turns).toEqual(['on', 'back'])
   })

   test('slow steps of a mouse add up at the edge', () => {
      const { turns, wheel } = open(end)
      wheel(15, 0)
      wheel(15, 300)
      expect(turns).toEqual([])
      wheel(15, 600)
      expect(turns).toEqual(['on'])
   })

   test('a movement down and up again within a chapter does not leave it', () => {
      const { turns, wheel } = open(start)
      wheel(300, 0)
      wheel(-200, 50)
      expect(turns).toEqual([])
   })

   test('a small, a sideways and a zooming movement open nothing', () => {
      const { turns, wheel, swipe } = open(whole)
      wheel(20, 0)
      wheel(90, 1000, { deltaX: 200 })
      wheel(90, 2000, { ctrlKey: true })
      swipe(30)
      swipe(80, 200)
      expect(turns).toEqual([])
   })

   test('a finger pulls up for the next chapter and down for the one before', () => {
      const { turns, state, swipe } = open(end)
      swipe(-200)
      swipe(200)
      state.at = start
      swipe(200)
      swipe(-200)
      expect(turns).toEqual(['on', 'back'])
   })

   test('a book cut into pages is left alone', () => {
      const { turns, wheel, swipe } = open(undefined)
      wheel(300, 0)
      swipe(300)
      expect(turns).toEqual([])
   })
})
