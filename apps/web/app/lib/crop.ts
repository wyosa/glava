import type { CropSpace } from '../../shared/crop'
import type { Crop } from '../../shared/pictures'
import { angleOf, frameOf, matrixOf } from '../../shared/crop'
import { MAX_TILT, MAX_ZOOM } from '../../shared/pictures'

interface Point {
   x: number
   y: number
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

// fitCrop moves the frame back inside the picture: there is nothing to show behind its edge.
export function fitCrop(crop: Crop, space: CropSpace): Crop {
   const zoom = clamp(crop.zoom, 1, MAX_ZOOM)
   const tilt = clamp(crop.tilt, -MAX_TILT, MAX_TILT)
   const fitted = { ...crop, zoom, tilt }
   const frame = frameOf(fitted, space)
   const cos = Math.abs(Math.cos(angleOf(fitted)))
   const sin = Math.abs(Math.sin(angleOf(fitted)))
   // Half of the room the turned frame takes along each side of the picture.
   const x = Math.min(0.5, (frame.width * cos + frame.height * sin) / 2 / space.width)
   const y = Math.min(0.5, (frame.width * sin + frame.height * cos) / 2 / space.height)
   return { ...fitted, x: clamp(crop.x, x, 1 - x), y: clamp(crop.y, y, 1 - y) }
}

function shifted(crop: Crop, space: CropSpace, frameWidth: number, by: Point): Crop {
   const [a, b, c, d] = matrixOf(crop, space, frameWidth)
   const area = a * d - b * c
   return {
      ...crop,
      x: crop.x - (d * by.x - c * by.y) / area / space.width,
      y: crop.y - (a * by.y - b * by.x) / area / space.height,
   }
}

// moveCrop drags the picture under the frame; by is counted in the pixels of the screen, as frameWidth is.
export function moveCrop(crop: Crop, space: CropSpace, frameWidth: number, by: Point): Crop {
   return fitCrop(shifted(crop, space, frameWidth, by), space)
}

// zoomCrop leaves in place what is under the point, counted from the middle of the frame.
export function zoomCrop(crop: Crop, space: CropSpace, frameWidth: number, to: { zoom: number; at: Point }): Crop {
   const zoom = clamp(to.zoom, 1, MAX_ZOOM)
   const rest = crop.zoom / zoom - 1
   return fitCrop({ ...shifted(crop, space, frameWidth, { x: to.at.x * rest, y: to.at.y * rest }), zoom }, space)
}

export function turnCrop(crop: Crop, space: CropSpace, quarters: number): Crop {
   return fitCrop({ ...crop, turns: (crop.turns + quarters + 4) % 4 }, space)
}

// mirrorCrop swaps left and right as the person sees them, so the turns go the other way.
export function mirrorCrop(crop: Crop): Crop {
   // Taken from zero, because a minus before it makes «−0».
   return { ...crop, turns: (4 - crop.turns) % 4, tilt: 0 - crop.tilt, isMirrored: !crop.isMirrored }
}
