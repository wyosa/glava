import { Buffer } from 'node:buffer'
import { basename } from 'node:path'
import { imageKey, storage } from '../../core/storage'

// The size stands after the colour profile and the notes of a camera, and those take no more than this.
const HEAD = 256 * 1024

type Size = [width: number, height: number]

// A JPEG is a row of segments, each with its length; the size is in the one that starts the frame.
function sizeOfJpeg(head: Buffer): Size | undefined {
   let at = 2
   while (at + 9 <= head.length) {
      const marker = head.readUInt8(at + 1)
      const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)
      if (isFrame) {
         return [head.readUInt16BE(at + 7), head.readUInt16BE(at + 5)]
      }
      // A marker may be led by spare 0xff.
      at += marker === 0xff ? 1 : 2 + head.readUInt16BE(at + 2)
   }
   return undefined
}

function sizeOfWebp(head: Buffer): Size | undefined {
   switch (head.toString('latin1', 12, 16)) {
      case 'VP8X':
         return [head.readUIntLE(24, 3) + 1, head.readUIntLE(27, 3) + 1]
      case 'VP8L': {
         const bits = head.readUInt32LE(21)
         return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]
      }
      case 'VP8 ':
         return [head.readUInt16LE(26) & 0x3fff, head.readUInt16LE(28) & 0x3fff]
      default:
         return undefined
   }
}

function sizeOf(head: Buffer): Size | undefined {
   if (head.length < 30) {
      return undefined
   }
   if (head.readUInt16BE(0) === 0xffd8) {
      return sizeOfJpeg(head)
   }
   return head.toString('latin1', 1, 4) === 'PNG' ? [head.readUInt32BE(16), head.readUInt32BE(20)] : sizeOfWebp(head)
}

// Every picture has a name of its own and never changes under it, so its file is read once.
const known = new Map<string, number | null>()
// How many pictures are read at once.
const AT_ONCE = 16

async function learnRatio(address: string): Promise<void> {
   const head = known.has(address) ? undefined : await storage.head(imageKey(basename(address)), HEAD)
   if (head !== undefined) {
      const [width, height] = sizeOf(Buffer.from(head)) ?? [0, 0]
      known.set(address, width === 0 || height === 0 ? null : Math.round((width / height) * 10_000) / 10_000)
   }
}

// learnRatios reads the covers before somebody asks for them: at the start of the server all there are, later every new one.
export async function learnRatios(addresses: string[]): Promise<void> {
   for (let i = 0; i < addresses.length; i += AT_ONCE) {
      await Promise.all(addresses.slice(i, i + AT_ONCE).map(learnRatio))
   }
}

// ratioOf tells the width of a picture by its height, so that a page keeps the right place for it before it loads.
export const ratioOf = (address: string): number | null => known.get(address) ?? null
