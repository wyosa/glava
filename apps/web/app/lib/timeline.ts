import { t } from '~/lib/i18n'

interface AudioFile {
   id: string
   name: string
   durationMs: number
}

interface Timecode {
   fileId: string
   startMs: number
   title: string
}

// All the times are milliseconds from the beginning of the book, whatever number of files it is cut into.
interface Track {
   id: string
   start: number
   end: number
}

export interface Segment {
   title: string
   start: number
   end: number
}

// soundOf is the recording of a book, file after file. Another recording has other ids.
export const soundOf = <File extends { type: string }>({ files }: { files: File[] }): File[] =>
   files.filter(({ type }) => type === 'audio')
export const idsOf = (files: { id: string }[]): string => files.map(({ id }) => id).join()

// How far the buttons beside «Play» go.
export const SKIP = 15_000
// A chapter that starts this close to the beginning of a file is the beginning.
const NEAR_START = 5000

export function tracksOf(files: AudioFile[]): Track[] {
   let start = 0
   return files.map(({ id, durationMs }) => {
      const track = { id, start, end: start + durationMs }
      start = track.end
      return track
   })
}

// segmentsOf cuts the book into chapters without gaps. A file nobody gave chapters to is a chapter by itself.
export function segmentsOf(files: AudioFile[], chapters: Timecode[]): Segment[] {
   const tracks = tracksOf(files)
   const starts = files.flatMap((file, i) => {
      const base = tracks[i]?.start ?? 0
      const own = chapters
         .filter(({ fileId }) => fileId === file.id)
         .map(({ startMs, title }) => ({ title, start: base + startMs }))
      if (own.length === 0) {
         return [{ title: file.name.replace(/\.\w+$/, ''), start: base }]
      }
      const [first, ...rest] = own
      return first === undefined || first.start - base > NEAR_START
         ? [{ title: t('chapters.start'), start: base }, ...own]
         : [{ ...first, start: base }, ...rest]
   })
   const end = tracks.at(-1)?.end ?? 0
   return starts.map((segment, i) => ({ ...segment, end: starts[i + 1]?.start ?? end }))
}

export function trackAt(tracks: Track[], ms: number): Track | undefined {
   return tracks.findLast(({ start }) => start <= ms) ?? tracks[0]
}

// inBook turns a moment of a file into a moment of the book; undefined when the file is gone.
export function inBook(tracks: Track[], fileId: string | null | undefined, ms: number | null | undefined): number | undefined {
   const track = tracks.find(({ id }) => id === fileId)
   return track && track.start + (ms ?? 0)
}
