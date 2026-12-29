import { parse } from 'node:path'
import { newId } from '../../core/id'
import { imageKey, storage } from '../../core/storage'
import { learnRatios } from './ratio'
import { listCovers, listPictures } from './store'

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
   const path = storage.temporary(name)
   await Bun.write(path, bytes)
   storage.place(path, imageKey(name))
   const address = `/api/images/${name}`
   await learnRatios([address])
   return address
}

// learnCovers reads the proportions of all the covers at the start of the server.
export const learnCovers = async (): Promise<void> => learnRatios(listCovers())

// Every change of a cover or an avatar leaves the old picture behind, and so does a form nobody saves. A moving picture lies
// beside its first frame under one name, and only one of the two has to be known.
export async function sweepPictures(): Promise<void> {
   const known = new Set(listPictures().map((address) => parse(address).name))
   await storage.sweep('images', (name) => known.has(parse(name).name))
}
