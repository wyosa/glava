import { Buffer } from 'node:buffer'
import { closeSync, openSync, readSync } from 'node:fs'
import { basename } from 'node:path'
import { imagePath } from './disk'

// The size stands after the colour profile and the notes of a camera, and those take no more than this.
const HEAD = 256 * 1024

function readHead(path: string): Buffer | undefined {
   try {
      const file = openSync(path, 'r')
      try {
         const head = Buffer.alloc(HEAD)
         return head.subarray(0, readSync(file, head, 0, HEAD, 0))
      } finally {
         closeSync(file)
      }
   } catch {
      return undefined
   }
}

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

// ratioOf tells the width of a picture by its height, so that a page keeps the right place for it before it loads.
export function ratioOf(address: string): number | null {
   const old = known.get(address)
   if (old !== undefined) {
      return old
   }
   const head = readHead(imagePath(basename(address)))
   if (head === undefined) {
      return null
   }
   const [width, height] = sizeOf(head) ?? [0, 0]
   const ratio = width === 0 || height === 0 ? null : Math.round((width / height) * 10_000) / 10_000
   known.set(address, ratio)
   return ratio
}
