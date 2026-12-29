import type { Crop } from './pictures'

export interface Size {
   width: number
   height: number
}

// What a crop is measured in: the size of the picture and how many times the frame is wider than high.
export interface CropSpace extends Size {
   aspect: number
}

interface Shape {
   aspect: number
   // The saved width in pixels: the largest size on the page, on a screen with two or three pixels in a point.
   width: number
   // The same for a picture that moves: it is seen worse than one that stands, and every frame of it weighs.
   movingWidth: number
   // A narrower picture already looks blurred on a big screen.
   enough: number
   // The strip in the middle that a wide screen shows, by the same measure as aspect.
   strip?: number
}

// The banner has these proportions in PublicPage: whole on a phone, the strip on a computer.
export const shapes: Record<'image' | 'banner', Shape> = {
   image: { aspect: 1, width: 1024, movingWidth: 512, enough: 256 },
   banner: { aspect: 3, width: 3000, movingWidth: 1920, enough: 1500, strip: 5 },
}
export type PictureField = keyof typeof shapes

export const wholeCrop: Crop = { x: 0.5, y: 0.5, zoom: 1, turns: 0, tilt: 0, isMirrored: false }

export const angleOf = ({ turns, tilt }: Crop) => ((turns * 90 + tilt) * Math.PI) / 180

// frameOf measures the frame in pixels of the picture.
export function frameOf(crop: Crop, { width, height, aspect }: CropSpace): Size {
   const cos = Math.abs(Math.cos(angleOf(crop)))
   const sin = Math.abs(Math.sin(angleOf(crop)))
   const widest = Math.min(width / (cos + sin / aspect), height / (sin + cos / aspect))
   return { width: widest / crop.zoom, height: widest / crop.zoom / aspect }
}

// The matrix that lays the picture under a frame of this width, counted from the middle of the frame. The preview and
// the saved file both use it, so they cannot differ.
export function matrixOf(crop: Crop, space: CropSpace, frameWidth: number): [number, number, number, number, number, number] {
   const scale = frameWidth / frameOf(crop, space).width
   const cos = Math.cos(angleOf(crop)) * scale
   const sin = Math.sin(angleOf(crop)) * scale
   const side = crop.isMirrored ? -1 : 1
   const [a, b, c, d] = [cos * side, sin * side, -sin, cos]
   const x = crop.x * space.width
   const y = crop.y * space.height
   return [a, b, c, d, -(a * x + c * y), -(b * x + d * y)]
}
