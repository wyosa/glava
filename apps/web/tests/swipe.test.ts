import { describe, expect, test } from 'bun:test'
import { isAcross, swipeStep } from '../app/lib/swipe'

describe('a swipe between the sections of a page', () => {
   test('a finger that has hardly moved has not chosen its way', () => {
      expect(isAcross({ dx: 6, dy: 2 })).toBeUndefined()
   })

   test('only a move that is clearly to a side is not scrolling', () => {
      expect(isAcross({ dx: -20, dy: 5 })).toBe(true)
      expect(isAcross({ dx: 20, dy: 18 })).toBe(false)
      expect(isAcross({ dx: 2, dy: 30 })).toBe(false)
   })

   test('a pull to the left opens the next one, to the right the one before', () => {
      expect(swipeStep(-120, 900)).toBe(1)
      expect(swipeStep(120, 900)).toBe(-1)
   })

   test('a short flick is enough, a short slow move is not', () => {
      expect(swipeStep(-40, 90)).toBe(1)
      expect(swipeStep(-40, 600)).toBe(0)
      expect(swipeStep(8, 10)).toBe(0)
   })
})
