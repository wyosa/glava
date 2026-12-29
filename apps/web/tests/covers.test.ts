import { expect, test } from 'bun:test'
import { Buffer } from 'node:buffer'
import { saveImage } from '../server/features/files/images'
import { ratioOf } from '../server/features/files/ratio'
import { addBook, register, send } from './client'

// Only the heads of pictures: nobody here looks at what they show.
const word = (n: number) => [n >> 8, n & 0xff]
const segment = (marker: number, body: number[]) => [0xff, marker, ...word(body.length + 2), ...body]
const frame = (width: number, height: number) => [8, ...word(height), ...word(width), 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]
const jpeg = (width: number, height: number) => [
   ...[0xff, 0xd8],
   // The notes of a camera may hold a small picture with a size of its own, and it is not the one to take.
   ...segment(0xe1, [0xff, 0xd8, ...segment(0xc0, frame(160, 120))]),
   ...segment(0xc4, [0, 0, 0]),
   ...segment(0xc2, frame(width, height)),
]
const chunk = (name: string, body: number[]) => [
   ...Buffer.from(`RIFF....WEBP${name}....`),
   ...body,
   ...Array.from<number>({ length: 12 }).fill(0),
]
const pictures = {
   jpeg: jpeg(600, 900),
   png: [0x89, ...Buffer.from('PNG\r\n\x1A\n....IHDR'), 0, 0, ...word(600), 0, 0, ...word(900), 8, 2, 0, 0, 0, 0, 0, 0, 0],
   'webp with a canvas': chunk('VP8X', [0, 0, 0, 0, 0x57, 0x02, 0, 0x83, 0x03, 0]),
   'webp without loss': chunk('VP8L', [0x2f, 0x57, 0xc2, 0xe0, 0x00]),
   'webp with loss': chunk('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, 0x58, 0x02, 0x84, 0x03]),
}

const save = async (bytes: number[]) => (await saveImage(new Uint8Array(bytes))) ?? ''

for (const [name, bytes] of Object.entries(pictures)) {
   test(`the proportions of a picture are read from its file: ${name}`, async () => {
      expect(ratioOf(await save(bytes))).toBe(0.6667)
   })
}

test('a broken picture and a lost file have no proportions', async () => {
   expect(ratioOf(await save([0xff, 0xd8, 0xff, ...Array.from<number>({ length: 40 }).fill(0)]))).toBeNull()
   expect(ratioOf('/api/images/nobody.jpg')).toBeNull()
})

test('a book comes with the proportions of its cover, in a list and by itself', async () => {
   const { cookie } = await register('cover editor', 'editor')
   const wide = await addBook(cookie, { title: 'Обложкин широкий', cover: await save(jpeg(800, 1000)) })
   const bare = await addBook(cookie, { title: 'Обложкин голый' })

   const list = (await (await send('GET', '/books?search=обложкин', { cookie })).json()) as { id: string; coverRatio: number }[]
   expect(new Map(list.map(({ id, coverRatio }) => [id, coverRatio]))).toEqual(
      new Map([
         [wide, 0.8],
         [bare, null],
      ] as never),
   )
   expect(await (await send('GET', `/books/${wide}`, { cookie })).json()).toMatchObject({ coverRatio: 0.8 })
})
