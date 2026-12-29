import type { Crop } from '../shared/pictures'
import { expect, test } from 'bun:test'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { isAnimated } from '../app/lib/gif'
import { wholeCrop } from '../shared/crop'
import { stillOf } from '../shared/pictures'
import { register, send } from './client'

const folder = mkdtempSync(join(process.env.DATA_DIR ?? '', 'moving-'))
const API = `${process.env.APP_URL}/api`
const { cookie } = await register('С гифкой', 'user')

// Four quarters of different colours show at once how a picture was turned.
const QUARTERS = [
   'color=red:s=160x120:r=10:d=1[a];color=lime:s=160x120:r=10:d=1[b]',
   'color=blue:s=160x120:r=10:d=1[c];color=white:s=160x120:r=10:d=1[d]',
   '[a][b]hstack[top];[c][d]hstack[bottom];[top][bottom]vstack,format=rgb8',
].join(';')

async function make(name: string, ...options: string[]): Promise<Uint8Array<ArrayBuffer>> {
   const path = join(folder, name)
   await Bun.$`ffmpeg -v error -y ${options} ${path}`
   return Bun.file(path).bytes()
}

const upload = async (body: Uint8Array<ArrayBuffer> | string, as = cookie) =>
   fetch(`${API}/moving`, { method: 'POST', headers: { cookie: as, origin: process.env.APP_URL ?? '' }, body })

async function pathOf(response: Response): Promise<string> {
   expect(response.status).toBe(200)
   return ((await response.json()) as { path: string }).path
}

const cut = async (source: string, crop: Crop, field = 'image') =>
   pathOf(await send('POST', '/moving/cut', { cookie, body: { source, crop, field } }))

const fileOf = (path: string) => join(process.env.DATA_DIR ?? '', 'images', path.split('/').pop() ?? '')
const about = async (path: string) =>
   (await Bun.$`ffprobe -v error -show_entries stream=codec_type,width,height:format=duration -of json ${fileOf(path)}`.json()) as {
      streams: { codec_type: string; width: number; height: number }[]
      format: { duration: string }
   }

// The colours in the four corners of the first frame: left and right on top, then at the bottom.
async function corners(path: string): Promise<string[]> {
   const frame = ['-frames:v', '1', '-vf', 'scale=8:8:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
   const pixels = new Uint8Array(await Bun.$`ffmpeg -v error -i ${fileOf(path)} ${frame}`.arrayBuffer())
   return [9, 14, 49, 54].map((n) => {
      const [red = 0, green = 0, blue = 0] = pixels.slice(n * 3, n * 3 + 3)
      return `${red > 128 ? 'r' : '-'}${green > 128 ? 'g' : '-'}${blue > 128 ? 'b' : '-'}`
   })
}
const [RED, LIME, BLUE, WHITE] = ['r--', '-g-', '--b', 'rgb']

const gif = await make('a.gif', '-filter_complex', QUARTERS)
const whole = await pathOf(await upload(gif))

test('a GIF becomes a video with a still beside it', async () => {
   expect(whole).toMatch(/^\/api\/images\/[\w-]+\.mp4$/)
   expect((await about(whole)).streams).toEqual([{ codec_type: 'video', width: 320, height: 240 }])
   expect(await corners(whole)).toEqual([RED, LIME, BLUE, WHITE])
   expect(await corners(stillOf(whole))).toEqual([RED, LIME, BLUE, WHITE])
})

test('a video loses its sound, its place and everything after the limit', async () => {
   const sources = ['-f', 'lavfi', '-i', 'color=red:s=64x64:r=5:d=20', '-f', 'lavfi', '-i', 'sine=d=20']
   const place = ['-metadata', 'location=+55.75+37.61/', '-metadata', 'title=Secret']
   const path = await pathOf(await upload(await make('a.mp4', ...sources, ...place)))
   const { streams, format } = await about(path)
   expect(streams.map(({ codec_type: type }) => type)).toEqual(['video'])
   expect(Number(format.duration)).toBeCloseTo(15, 0)
   const bytes = await Bun.file(fileOf(path)).text()
   expect(bytes).not.toContain('+55.75')
   expect(bytes).not.toContain('Secret')
})

test('the server cuts what the editor shows', async () => {
   expect(await corners(await cut(whole, wholeCrop))).toEqual([RED, LIME, BLUE, WHITE])
   expect(await corners(await cut(whole, { ...wholeCrop, turns: 1 }))).toEqual([BLUE, RED, WHITE, LIME])
   expect(await corners(await cut(whole, { ...wholeCrop, turns: 3, isMirrored: true }))).toEqual([RED, BLUE, LIME, WHITE])
   const corner = { ...wholeCrop, x: 0.8, y: 0.8, zoom: 3 }
   expect(await corners(await cut(whole, corner))).toEqual([WHITE, WHITE, WHITE, WHITE])
   expect(await corners(await cut(whole, { ...corner, tilt: 30, turns: 2 }))).toEqual([WHITE, WHITE, WHITE, WHITE])
   expect(await about(await cut(whole, wholeCrop, 'banner'))).toMatchObject({ streams: [{ width: 320, height: 106 }] })
})

test('a phone gets a video in parts', async () => {
   const response = await fetch(`${API}${whole.replace('/api', '')}`, { headers: { range: 'bytes=0-1' } })
   expect(response.status).toBe(206)
   expect(response.headers.get('content-type')).toBe('video/mp4')
   expect((await response.bytes()).length).toBe(2)
})

test('strangers, other files and playlists are refused', async () => {
   expect((await upload(gif, '')).status).toBe(401)
   expect((await send('POST', '/moving/cut', { body: { source: whole, crop: wholeCrop, field: 'image' } })).status).toBe(401)
   const playlist = '#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:1,\nfile:///etc/passwd\n#EXT-X-ENDLIST\n'
   for (const wrong of ['', 'Просто текст', playlist, 'GIF89a и больше ничего', '\0\0\0\x18ftypisom']) {
      expect((await upload(wrong)).status).toBe(400)
   }
   for (const [source, status] of [
      ['/api/images/none.mp4', 404],
      [stillOf(whole), 400],
      ['/api/images/../glava.mp4', 400],
   ] as const) {
      expect((await send('POST', '/moving/cut', { cookie, body: { source, crop: wholeCrop, field: 'image' } })).status).toBe(
         status,
      )
   }
})

test('a GIF of one frame is a picture like any other', async () => {
   expect(isAnimated(gif)).toBe(true)
   expect(isAnimated(await make('one.gif', '-f', 'lavfi', '-i', 'color=red:s=64x64:r=1:d=1'))).toBe(false)
})
