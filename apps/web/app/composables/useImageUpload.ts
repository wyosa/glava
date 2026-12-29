import type { PictureField } from '#shared/crop'
import type { Crop, PictureEdit } from '#shared/pictures'
import type { PictureChange } from '~/lib/types'
import { parseResponse } from 'hono/client'
import { shapes, wholeCrop } from '#shared/crop'
import { isMoving, MAX_MOVING, stillOf } from '#shared/pictures'
import { api } from '~/lib/api'
import { isAnimated } from '~/lib/gif'
import { cutImage, loadImage, PictureError, shrinkImage } from '~/lib/image'

// The longest side of a whole picture: the canvas of an iPhone holds no more than 4096 × 4096.
const SOURCE_SIDE = 4096

export async function uploadImage(file: Blob, maxSide: number): Promise<string> {
   return send(await shrinkImage(file, maxSide))
}

async function send(body: Blob): Promise<string> {
   const { path } = await parseResponse(api.images.$post({}, { init: { body } }))
   return path
}

// A whole picture on the screen of the editor. blob is there until the server has it.
export interface OpenPicture {
   // The first frame when the picture moves: both are of one size.
   image: HTMLImageElement
   blob?: Blob
   // The address of what moves. The server has it from the start, because only the server can cut it.
   moving?: string
   crop: Crop
}

// A GIF of one frame is a picture like any other.
export const isMovingFile = async (file: Blob): Promise<boolean> =>
   file.type === 'image/gif' ? isAnimated(new Uint8Array(await file.arrayBuffer())) : file.type.startsWith('video/')

export async function openMoving(file: Blob): Promise<OpenPicture> {
   if (file.size > MAX_MOVING) {
      throw new PictureError('Файл больше 100 МБ. Обрежьте его и попробуйте ещё раз')
   }
   const { path } = await parseResponse(api.moving.$post({}, { init: { body: file } }))
   return openSource({ source: path, crop: wholeCrop })
}

export async function openFile(file: Blob | HTMLImageElement): Promise<OpenPicture> {
   const blob = await shrinkImage(file, SOURCE_SIDE)
   return { image: await loadImage(URL.createObjectURL(blob)), blob, crop: wholeCrop }
}

// The server keeps only pictures of its own, and the first avatar comes from Google, Telegram or GitHub.
export async function openSource({ source, crop }: PictureEdit): Promise<OpenPicture> {
   if (isMoving(source)) {
      return { image: await loadImage(stillOf(source)), moving: source, crop }
   }
   const image = await loadImage(source)
   return source.startsWith('/') ? { image, crop } : openFile(image)
}

// openSaved goes back to the whole picture with the part chosen last time. A picture without it is taken as it is.
export async function openSaved(field: PictureField, path: string): Promise<OpenPicture> {
   const edits = await parseResponse(api.people.me.pictures.$get())
   return openSource(edits[field] ?? { source: path, crop: wholeCrop })
}

export async function uploadCut({ image, blob, moving }: OpenPicture, crop: Crop, field: PictureField): Promise<PictureChange> {
   if (moving !== undefined) {
      const { path } = await parseResponse(api.moving.cut.$post({ json: { source: moving, crop, field } }))
      return { path, source: moving, crop }
   }
   const { aspect, width } = shapes[field]
   const cut = await cutImage(image, crop, { width: image.naturalWidth, height: image.naturalHeight, aspect }, width)
   const [path, source] = await Promise.all([send(cut), blob ? send(blob) : new URL(image.src).pathname])
   return { path, source, crop }
}
