import type { CropSpace } from '#shared/crop'
import type { Crop } from '#shared/pictures'
import { frameOf, matrixOf } from '#shared/crop'
import { t } from '~/lib/i18n'

const QUALITY = 0.9

export class PictureError extends Error {}

async function draw(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void): Promise<Blob> {
   const canvas = document.createElement('canvas')
   canvas.width = width
   canvas.height = height
   const context = canvas.getContext('2d')
   if (context === null) {
      throw new PictureError(t('picture.noMemory'))
   }
   // JPEG knows no transparency and would make it black.
   context.fillStyle = 'white'
   context.fillRect(0, 0, width, height)
   context.imageSmoothingQuality = 'high'
   paint(context)
   return new Promise((resolve, reject) => {
      canvas.toBlob(
         (blob) => (blob === null ? reject(new PictureError(t('picture.noMemory'))) : resolve(blob)),
         'image/jpeg',
         QUALITY,
      )
   })
}

// shrinkImage makes a JPEG no bigger than the screen needs, so a photo of ten megabytes does not go to the server.
export async function shrinkImage(file: Blob | HTMLImageElement, maxSide: number): Promise<Blob> {
   const picture = await createImageBitmap(file).catch(() => {
      throw new PictureError(t('picture.unreadable'))
   })
   const scale = Math.min(1, maxSide / Math.max(picture.width, picture.height))
   const width = Math.round(picture.width * scale)
   const height = Math.round(picture.height * scale)
   return draw(width, height, (context) => context.drawImage(picture, 0, 0, width, height))
}

// A picture of another site opens only when that site allows it: without its leave the canvas gives nothing back.
export async function loadImage(url: string): Promise<HTMLImageElement> {
   const image = new Image()
   image.crossOrigin = 'anonymous'
   image.src = url
   await image.decode().catch(() => {
      throw new PictureError(t('picture.foreign'))
   })
   return image
}

// cutSize never exceeds what the person has chosen: a stretched picture only weighs more.
export function cutSize(crop: Crop, space: CropSpace, maxWidth: number): { width: number; height: number } {
   const width = Math.floor(Math.min(maxWidth, frameOf(crop, space).width))
   return { width, height: Math.floor(width / space.aspect) }
}

export async function cutImage(image: HTMLImageElement, crop: Crop, space: CropSpace, maxWidth: number): Promise<Blob> {
   const { width, height } = cutSize(crop, space, maxWidth)
   const [a, b, c, d, e, f] = matrixOf(crop, space, width)
   return draw(width, height, (context) => {
      context.setTransform(a, b, c, d, e + width / 2, f + height / 2)
      context.drawImage(image, 0, 0)
   })
}
