import type { CropSpace } from '../shared/crop'
import type { Crop } from '../shared/pictures'
import { expect, test } from 'bun:test'
import { fitCrop, mirrorCrop, moveCrop, turnCrop, zoomCrop } from '../app/lib/crop'
import { frameOf, matrixOf, wholeCrop } from '../shared/crop'

const wide: CropSpace = { width: 4000, height: 2000, aspect: 3 }
const tall: CropSpace = { width: 3000, height: 4000, aspect: 1 }
const FRAME = 600

// Where a point of the picture is on the screen, counted from the middle of the frame.
function onScreen(crop: Crop, space: CropSpace, x: number, y: number): [number, number] {
   const [a, b, c, d, e, f] = matrixOf(crop, space, FRAME)
   return [a * x + c * y + e, b * x + d * y + f]
}

// The point of the picture under a point of the screen.
function under(crop: Crop, space: CropSpace, x: number, y: number): [number, number] {
   const [a, b, c, d, e, f] = matrixOf(crop, space, FRAME)
   const area = a * d - b * c
   return [(d * (x - e) - c * (y - f)) / area, (a * (y - f) - b * (x - e)) / area]
}

function expectInside(crop: Crop, space: CropSpace): void {
   for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
   ] as const) {
      const [left, top] = under(crop, space, (x * FRAME) / 2, (y * FRAME) / space.aspect / 2)
      expect(left).toBeGreaterThan(-0.01)
      expect(left).toBeLessThan(space.width + 0.01)
      expect(top).toBeGreaterThan(-0.01)
      expect(top).toBeLessThan(space.height + 0.01)
   }
}

test('the first frame is the largest one that fits', () => {
   expect(frameOf(wholeCrop, wide).width).toBeCloseTo(4000)
   expect(frameOf(wholeCrop, tall).width).toBeCloseTo(3000)
   expect(frameOf({ ...wholeCrop, turns: 1 }, wide).width).toBeCloseTo(2000)
})

test('the frame never leaves the picture, whatever is done to it', () => {
   for (const space of [wide, tall]) {
      for (const tilt of [-45, -12.5, 0, 7, 45]) {
         for (const turns of [0, 1, 2, 3]) {
            const crop = fitCrop({ ...wholeCrop, x: 0, y: 1, zoom: 1.3, tilt, turns, isMirrored: tilt > 0 }, space)
            expectInside(crop, space)
            expectInside(moveCrop(crop, space, FRAME, { x: -5000, y: 5000 }), space)
            expectInside(zoomCrop(crop, space, FRAME, { zoom: 0.1, at: { x: 90, y: -40 } }), space)
            expectInside(turnCrop(crop, space, -1), space)
         }
      }
   }
})

test('the picture follows the finger', () => {
   const crop: Crop = { ...wholeCrop, zoom: 3, turns: 1, tilt: 20, isMirrored: true }
   const point = under(crop, wide, 0, 0)
   const [x, y] = onScreen(moveCrop(crop, wide, FRAME, { x: 25, y: -10 }), wide, ...point)
   expect(x).toBeCloseTo(25)
   expect(y).toBeCloseTo(-10)
})

test('what is under the fingers stays there while they zoom', () => {
   const crop: Crop = { ...wholeCrop, zoom: 2, tilt: -15 }
   const at = { x: 40, y: 30 }
   const zoomed = zoomCrop(crop, wide, FRAME, { zoom: 5, at })
   const [x, y] = onScreen(zoomed, wide, ...under(crop, wide, at.x, at.y))
   expect(zoomed.zoom).toBe(5)
   expect(x).toBeCloseTo(at.x)
   expect(y).toBeCloseTo(at.y)
})

test('a mirror swaps left and right on the screen, also of a turned picture', () => {
   const crop: Crop = { ...wholeCrop, zoom: 2, turns: 1, tilt: 10 }
   const [x, y] = onScreen(crop, tall, 1000, 1500)
   const [mirroredX, mirroredY] = onScreen(mirrorCrop(crop), tall, 1000, 1500)
   expect(mirroredX).toBeCloseTo(-x)
   expect(mirroredY).toBeCloseTo(y)
   expect(mirrorCrop(mirrorCrop(crop))).toEqual(crop)
   expect(mirrorCrop(mirrorCrop(wholeCrop))).toEqual(wholeCrop)
})
