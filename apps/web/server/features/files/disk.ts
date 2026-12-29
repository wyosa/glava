import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join, parse } from 'node:path'
import { env } from '../../core/env'
import { newId } from '../../core/id'

function folder(name: string): string {
   const path = join(env.dataDir, name)
   mkdirSync(path, { recursive: true })
   return path
}

export const uploadsFolder = folder('uploads')
const booksFolder = folder('books')
const imagesFolder = folder('images')

export const bookPath = (name: string): string => join(booksFolder, name)
export const imagePath = (name: string): string => join(imagesFolder, name)
export const uploadPath = (name: string): string => join(uploadsFolder, name)

export function removeBookFile(name: string): void {
   rmSync(bookPath(name), { force: true })
}

export function removeUpload(path: string): void {
   rmSync(path, { force: true })
   // What the upload protocol notes about the file.
   rmSync(`${path}.json`, { force: true })
}

const WEEK = 7 * 24 * 60 * 60 * 1000

function sweep(path: string, isNeeded: (name: string) => boolean): void {
   for (const name of readdirSync(path)) {
      const file = join(path, name)
      if (!isNeeded(name) && Date.now() - statSync(file).mtimeMs > WEEK) {
         rmSync(file, { force: true })
      }
   }
}

// An upload nobody goes on with is refused after a week, but its file would stay for good.
export const UPLOAD_LIFE = WEEK
export function sweepUploads(): void {
   sweep(uploadsFolder, () => false)
}

// sweepImages leaves the pictures of these addresses and the new ones: they may wait in a form that is still open. A moving
// picture lies beside its first frame under one name, and only one of the two has to be known.
export function sweepImages(addresses: Set<string>): void {
   const known = new Set([...addresses].map((address) => parse(address).name))
   sweep(imagesFolder, (name) => known.has(parse(name).name))
}

const signatures = {
   jpg: [0xff, 0xd8, 0xff],
   png: [0x89, 0x50, 0x4e, 0x47],
   webp: [0x52, 0x49, 0x46, 0x46],
}

// saveImage trusts the first bytes of the file, not its name, and answers with the address of the picture.
export async function saveImage(bytes: Uint8Array): Promise<string | undefined> {
   const extension = Object.entries(signatures).find(([, signature]) => signature.every((byte, i) => bytes[i] === byte))?.[0]
   if (extension === undefined) {
      return undefined
   }
   const name = `${newId()}.${extension}`
   await Bun.write(imagePath(name), bytes)
   return `/api/images/${name}`
}
