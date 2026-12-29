import type { PictureField } from '../../../shared/crop'
import type { Crop } from '../../../shared/pictures'
import { rmSync } from 'node:fs'
import { angleOf, frameOf, matrixOf, shapes } from '../../../shared/crop'
import { MOVING_SECONDS } from '../../../shared/pictures'
import { refusal } from '../../core/errors'
import { newId } from '../../core/id'
import { imageKey, storage } from '../../core/storage'

// The longest side of a whole picture, from which the person cuts a part.
const SOURCE_SIDE = 1920
// A file made to hang the program does not hold the server for longer.
const PATIENCE = 3 * 60 * 1000

// Half of the pixels of a phone hold no colour of their own, so both sides are even.
const even = (length: number) => Math.max(2, Math.round(length / 2) * 2)

// The colours are named, or each browser guesses them in its own way.
const colours =
   'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709'
// A GIF without a background gets a white one, as other pictures do: a video knows no transparency.
const onWhite = 'format=rgba,split[under][over];[under]drawbox=c=white:t=fill:replace=1[white];[white][over]overlay=format=rgb'
// The iPhone shoots in HDR, and on other screens it comes out grey: its white is at three quarters of the scale.
const fromHdr =
   "colorspace=all=bt709:ispace=bt2020ncl:iprimaries=bt2020:itrc=bt2020-10:format=yuv420p10,format=gbrp10,curves=all='0/0 0.5/0.58 0.75/0.9 1/1'"
// 60 frames in a second become 30, and 50 become 25: evenly, so the movement stays smooth.
const calm = 'fps=source_fps/ceil(source_fps/31)'
const shrink = (() => {
   const scale = `min(1,${SOURCE_SIDE}/max(iw*sar,ih))`
   return `scale=w='ceil(iw*sar*${scale}/2)*2':h='ceil(ih*${scale}/2)*2',setsar=1`
})()

// Left to itself, ffmpeg takes every core and a gigabyte of memory for a video of a phone. With two threads it takes a third
// of that and is hardly slower.
const threads = ['-threads', '2']

// Asked politely to stop, ffmpeg ends as if the file were bad.
const limits = { stderr: 'inherit', timeout: PATIENCE, killSignal: 'SIGKILL' } as const

async function ffmpeg(...options: string[]): Promise<void> {
   const common = ['-v', 'error', '-nostdin', '-protocol_whitelist', 'file', '-filter_threads', '2', ...threads]
   const run = Bun.spawn(['ffmpeg', ...common, ...options], { stdout: 'ignore', ...limits })
   const code = await run.exited
   if (run.signalCode !== null) {
      throw refusal(503, 'movingTooHard')
   }
   if (code !== 0) {
      throw refusal(400, 'movingUnreadable')
   }
}

// One file at a time: a person may send a banner and an avatar together, and a small server has no memory for both.
let last: Promise<unknown> = Promise.resolve()
async function inTurn<T>(work: () => Promise<T>): Promise<T> {
   const result = last.then(work)
   last = result.catch(() => {})
   return result
}

// save writes the MP4 and its first frame. A phone writes the place into its videos, so no notes of the file are kept.
async function save(input: string[], filters: string[], quality: string[]): Promise<string> {
   const id = newId()
   const names = [`${id}.mp4`, `${id}.jpg`] as const
   const [moving, still] = [storage.temporary(names[0]), storage.temporary(names[1])]
   const write = async () => {
      await ffmpeg(
         ...input,
         ...['-map', '0:V:0', '-map_metadata', '-1', '-map_chapters', '-1', '-t', String(MOVING_SECONDS)],
         ...['-vf', [...filters, colours].join(), '-c:v', 'libx264', ...threads, ...quality, '-movflags', '+faststart', moving],
      )
      await ffmpeg('-i', moving, '-frames:v', '1', '-vf', 'scale=out_color_matrix=bt601:out_range=pc', '-q:v', '3', still)
   }
   try {
      await inTurn(write)
      storage.place(still, imageKey(names[1]))
      storage.place(moving, imageKey(names[0]))
   } catch (error) {
      rmSync(moving, { force: true })
      rmSync(still, { force: true })
      throw error
   }
   return `/api/images/${id}.mp4`
}

interface Look {
   width: number
   height: number
   color_transfer?: string
}

async function look(input: string[]): Promise<Look> {
   const wanted = ['-select_streams', 'V:0', '-show_entries', 'stream=width,height,color_transfer', '-of', 'json']
   const run = Bun.spawn(['ffprobe', '-v', 'error', '-protocol_whitelist', 'file', ...wanted, ...input], limits)
   const { streams = [] } = (await new Response(run.stdout).json().catch(() => ({}))) as { streams?: Look[] }
   const [stream] = streams
   if (stream === undefined) {
      throw refusal(400, 'movingUnreadable')
   }
   return stream
}

// The first bytes choose the reader of the file. Left to itself, ffmpeg also opens playlists, and those lead it to other
// files of the server.
async function formatOf(path: string): Promise<string | undefined> {
   const start = await Bun.file(path).slice(0, 12).bytes()
   const text = String.fromCharCode(...start)
   if (text.startsWith('GIF8')) {
      return 'gif'
   }
   if (text.startsWith('\x1A\x45\xDF\xA3')) {
      return 'matroska'
   }
   return text.slice(4, 8) === 'ftyp' ? 'mov' : undefined
}

// takeMoving makes the whole picture of a GIF or a video and answers with its address. Safe for a file of a stranger.
export async function takeMoving(path: string): Promise<string> {
   const format = await formatOf(path)
   if (format === undefined) {
      throw refusal(400, 'movingUnreadable')
   }
   const input = ['-f', format, '-i', path]
   const { color_transfer: transfer } = await look(input)
   const filters = [calm, shrink, ...(format === 'gif' ? [onWhite] : []), ...(transfer === 'arib-std-b67' ? [fromHdr] : [])]
   return save(input, filters, ['-preset', 'veryfast', '-crf', '20'])
}

const turns = [[], ['transpose=clock'], ['hflip', 'vflip'], ['transpose=cclock']]

// cutMoving takes a part of what takeMoving has made, the same that the editor shows by the same matrix.
export async function cutMoving(source: string, crop: Crop, field: PictureField): Promise<string> {
   const input = ['-i', source]
   const { width, height } = await look(input)
   const { aspect, movingWidth } = shapes[field]
   const space = { width, height, aspect }
   const frame = frameOf(crop, space)
   // How far the middle of the picture is from the middle of the frame, when the picture is turned but not scaled.
   const [a, b, c, d, e, f] = matrixOf(crop, space, frame.width)
   const x = (a * width + c * height) / 2 + e
   const y = (b * width + d * height) / 2 + f
   const tilt = angleOf({ ...crop, turns: 0 })
   const cutWidth = even(Math.min(movingWidth, frame.width))
   const filters = [
      ...(crop.isMirrored ? ['hflip'] : []),
      ...(turns[crop.turns] ?? []),
      ...(tilt === 0 ? [] : [`rotate=${tilt}:ow=rotw(${tilt}):oh=roth(${tilt})`]),
      `crop=${frame.width}:${frame.height}:(iw-ow)/2-(${x}):(ih-oh)/2-(${y})`,
      `scale=${cutWidth}:${even(cutWidth / aspect)}:flags=lanczos,setsar=1`,
   ]
   return save(input, filters, ['-preset', 'fast', '-crf', '23'])
}
