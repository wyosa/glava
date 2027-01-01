import { describe, expect, test } from 'bun:test'
import { wheelTurns } from '../app/lib/wheelTurns'

// What a wheel says, one word after another, and the pages it turns.
function turnsOf(pushes: { deltaY: number; after: number; deltaX?: number }[]): string[] {
   const turnOf = wheelTurns()
   let time = 1000
   return pushes.flatMap(({ deltaY, after, deltaX = 0 }) => {
      time += after
      return turnOf({ deltaX, deltaY, time }) ?? []
   })
}

// A swipe on a touchpad: the fingers speed up, and then the stream fades by itself.
function swipe(way: 1 | -1, strength = 40) {
   const fingers = Array.from({ length: 15 }, (_, i) => 1 + (strength * i) / 15)
   const fading = Array.from({ length: 90 }, (_, i) => strength * 0.95 ** i).filter((delta) => delta >= 0.5)
   return [...fingers, ...fading].map((delta) => ({ deltaY: way * Math.round(delta), after: 12 }))
}

describe('the wheel turns pages', () => {
   test('a page for every step of a mouse', () => {
      expect(turnsOf([100, 100, -100].map((deltaY) => ({ deltaY, after: 300 })))).toEqual(['on', 'on', 'back'])
   })

   test('the slowest step of a mouse is enough', () => {
      expect(turnsOf([{ deltaY: 4, after: 0 }])).toEqual(['on'])
   })

   test('one page for a swipe on a touchpad, weak or strong', () => {
      expect(turnsOf(swipe(1))).toEqual(['on'])
      expect(turnsOf(swipe(-1, 12))).toEqual(['back'])
      expect(turnsOf(swipe(1, 200))).toEqual(['on'])
   })

   test('a swipe back turns back at once, though the last one still fades', () => {
      expect(turnsOf([...swipe(1).slice(0, 40), ...swipe(-1)])).toEqual(['on', 'back'])
   })

   test('fingers that only lie on a touchpad turn nothing', () => {
      expect(turnsOf([1, 0, 1, 2, 1, 1].map((deltaY) => ({ deltaY, after: 12 })))).toEqual([])
   })

   test('a wheel that is rolled on turns page after page', () => {
      const second = Array.from({ length: 50 }, () => ({ deltaY: 100, after: 40 }))
      expect(turnsOf(second)).toEqual(['on', 'on', 'on'])
   })

   test('a swipe to a side is left to the browser', () => {
      expect(turnsOf([30, 60, 60].map((deltaX) => ({ deltaX, deltaY: 10, after: 12 })))).toEqual([])
   })
})
