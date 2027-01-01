import type { Command, Message, Playback } from '../shared/player'
import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { db } from '../server/core/db'
import { books, files, textPlaces } from '../server/core/schema'
import { register, send } from './client'

const HOUR = 3_600_000

interface Person {
   cookie: string
   id: string
}

let person: Person
let stranger: Person
const open: { stop: () => void }[] = []
// The app numbers its words anew on every page, and the page is then another device; here the devices share their names.
let n = 0

beforeAll(async () => {
   person = await register('listener', 'user')
   stranger = await register('another listener', 'user')
   for (const book of ['war', 'peace']) {
      db.insert(books).values({ id: book, title: book }).run()
      for (const position of [0, 1]) {
         const id = `${book}-${position}`
         const file = { id, bookId: book, type: 'audio' as const, path: id, name: id, size: 1 }
         db.insert(files)
            .values({ ...file, position, durationMs: HOUR })
            .run()
      }
   }
})
afterEach(() => {
   open.splice(0).forEach(({ stop }) => {
      stop()
   })
})

// A device as the app is one: it listens to the line and tells about its sound.
async function device(id: string, { cookie }: Person = person) {
   const messages: Message[] = []
   const line = new AbortController()
   const headers = { cookie, 'x-device': id, 'content-type': 'application/json' }
   const url = `${process.env.APP_URL}/api/my/player`
   const response = await fetch(`${url}/events?device=${id}&name=${id}`, { headers, signal: line.signal })
   expect(response.headers.get('content-type')).toBe('text/event-stream')

   let isOpen = true
   let rest = ''
   const reading = (async () => {
      for await (const bytes of response.body!.pipeThrough(new TextDecoderStream())) {
         const parts = (rest + bytes).split('\n\n')
         rest = parts.pop() ?? ''
         messages.push(...parts.map((part) => JSON.parse(part.replace(/^data: /, '')) as Message))
      }
   })()
      .catch(() => undefined)
      .finally(() => {
         isOpen = false
      })
   const stop = () => {
      line.abort()
   }
   open.push({ stop })

   const now = { bookId: 'war', fileId: 'war-0', ms: 0, age: 0, isPlaying: true, speed: 1, sleep: null }
   const ask = async (method: string, path: string, body?: unknown) =>
      fetch(url + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
   return {
      messages,
      stop,
      reading,
      ask,
      isOpen: () => isOpen,
      say: async (news: object = {}): Promise<Playback | null> => {
         n += 1
         const response = await ask('PUT', '', { ...now, n, keep: false, claims: false, continues: false, ...news })
         expect(response.status).toBe(200)
         return ((await response.json()) as { playback: Playback | null }).playback
      },
      command: async (to: string, command: Command) => (await ask('POST', '/commands', { to, command })).status,
      last: <T extends Message['type']>(type: T) =>
         messages.findLast((message): message is Extract<Message, { type: T }> => message.type === type),
   }
}

async function until(isTrue: () => boolean): Promise<void> {
   for (let i = 0; i < 100 && !isTrue(); i++) {
      await Bun.sleep(10)
   }
   expect(isTrue()).toBe(true)
}

const savedPlace = async (book: string, { cookie } = person) => {
   const response = await send('GET', `/books/${book}`, { cookie })
   const { progress } = (await response.json()) as { progress: { audioFileId: string; audioMs: number } | null }
   return progress && [progress.audioFileId, progress.audioMs]
}

describe('the sound of one person', () => {
   test('is on one device, and the others see the same second', async () => {
      const phone = await device('phone')
      const laptop = await device('laptop')
      await phone.say({ claims: true, ms: 60_000, speed: 1.5 })

      await until(() => laptop.last('playback')?.playback?.isPlaying === true)
      expect(laptop.last('playback')?.playback).toMatchObject({
         bookId: 'war',
         fileId: 'war-0',
         ms: 60_000,
         speed: 1.5,
         device: { id: 'phone', name: 'phone' },
      })
      expect(laptop.last('devices')?.devices.map(({ id }) => id)).toEqual(['phone', 'laptop'])
   })

   test('moves to another device at the second it has reached', async () => {
      const phone = await device('phone')
      const laptop = await device('laptop')
      const start = Date.now()
      await phone.say({ claims: true, ms: 60_000, speed: 2 })
      await Bun.sleep(300)

      const moved = await laptop.say({ claims: true, continues: true, ms: 5000, speed: 2 })
      expect(moved?.device?.id).toBe('laptop')
      // A busy machine takes longer, and the sound goes on meanwhile.
      expect(moved?.ms).toBeWithin(60_550, 60_001 + 2 * (Date.now() - start))
      await until(() => phone.last('playback')?.playback?.device?.id === 'laptop')

      // The phone has not heard yet and speaks on: its word counts for nothing.
      expect((await phone.say({ ms: 1 }))?.device?.id).toBe('laptop')
      expect(await savedPlace('war')).toEqual(['war-0', moved!.ms])
   })

   test('a device that slept goes on from the place of the others, unless the person picks one', async () => {
      const phone = await device('phone')
      const laptop = await device('laptop')
      await phone.say({ claims: true, ms: 1000, isPlaying: false })
      await laptop.say({ claims: true, fileId: 'war-1', ms: 500_000, isPlaying: false })

      expect(await phone.say({ claims: true, continues: true, ms: 1000 })).toMatchObject({ fileId: 'war-1', ms: 500_000 })
      expect(await phone.say({ claims: true, ms: 7000 })).toMatchObject({ fileId: 'war-0', ms: 7000 })
   })

   test('goes on in the new recording when an editor has replaced the one it stopped in', async () => {
      const file = { bookId: 'draft', type: 'audio' as const, path: 'd', name: 'd', size: 1, durationMs: HOUR }
      db.insert(books).values({ id: 'draft', title: 'draft' }).run()
      db.insert(files)
         .values({ ...file, id: 'draft-old' })
         .run()
      const phone = await device('phone')
      await phone.say({ claims: true, bookId: 'draft', fileId: 'draft-old', ms: 90_000, isPlaying: false })
      db.delete(files).where(eq(files.id, 'draft-old')).run()
      db.insert(files)
         .values({ ...file, id: 'draft-new' })
         .run()

      const news = { claims: true, continues: true, bookId: 'draft', fileId: 'draft-new', ms: 0 }
      expect(await phone.say(news)).toMatchObject({ fileId: 'draft-new', ms: 0, isPlaying: true })
      expect(await savedPlace('draft')).toEqual(['draft-new', 0])
   })

   test('a device that vanishes stops at its last word', async () => {
      const phone = await device('phone')
      const laptop = await device('laptop')
      await phone.say({ claims: true, ms: 60_000 })
      phone.stop()
      await until(() => laptop.last('devices')?.devices.length === 1)
      await Bun.sleep(200)
      expect((await laptop.say({ claims: true, continues: true }))?.ms).toBe(60_000)
   })

   test('an older word that comes later changes nothing', async () => {
      const phone = await device('phone')
      await phone.say({ claims: true, ms: 10_000, n: 1000 })
      await phone.say({ ms: 9000, n: 999 })
      n = 1000
      expect(await savedPlace('war')).toEqual(['war-0', 10_000])
   })

   test('what was heard without a network counts only when nobody has listened since', async () => {
      const phone = await device('phone')
      const laptop = await device('laptop')
      await laptop.say({ claims: true, ms: 20_000, isPlaying: false })
      await laptop.say({ claims: true, bookId: 'peace', fileId: 'peace-0', ms: 5000, isPlaying: false })
      await Bun.sleep(100)

      const late = { claims: true, isPlaying: false }
      expect(await phone.say({ ...late, ms: 1000, age: HOUR })).toMatchObject({ bookId: 'peace', ms: 5000 })
      expect(await savedPlace('war')).toEqual(['war-0', 20_000])
      expect(await phone.say({ ...late, ms: 30_000, age: 20 })).toMatchObject({ bookId: 'war', ms: 30_000 })

      await laptop.say({ claims: true, bookId: 'peace', fileId: 'peace-0', ms: 6000 })
      // Another book may gain by it, but the sound of the laptop stays.
      await Bun.sleep(50)
      expect(await phone.say({ ...late, ms: 40_000, age: 10 })).toMatchObject({ bookId: 'peace', isPlaying: true })
      expect(await savedPlace('war')).toEqual(['war-0', 40_000])
   })

   test('closes everywhere, but not while it plays', async () => {
      const phone = await device('phone')
      const laptop = await device('laptop')
      await phone.say({ claims: true, ms: 1000 })
      await laptop.ask('DELETE', '')
      expect((await laptop.say())?.isPlaying).toBe(true)

      await phone.say({ ms: 2000, isPlaying: false })
      await phone.ask('DELETE', '')
      await until(() => laptop.last('playback')?.playback === null)
      expect(await savedPlace('war')).toEqual(['war-0', 2000])
      const tablet = await device('tablet')
      await until(() => tablet.last('playback') !== undefined)
      expect(tablet.last('playback')?.playback).toBeNull()
   })
})

describe('the line', () => {
   test('carries commands to the device they are for', async () => {
      const phone = await device('phone')
      const laptop = await device('laptop')
      expect(await laptop.command('phone', { do: 'goTo', ms: 5000 })).toBe(200)
      await until(() => phone.last('command') !== undefined)
      expect(phone.last('command')?.command).toEqual({ do: 'goTo', ms: 5000 })
      expect(laptop.last('command')).toBeUndefined()
      expect(await laptop.command('fridge', { do: 'pause' })).toBe(404)

      phone.stop()
      await until(() => laptop.last('devices')?.devices.length === 1)
      expect(await laptop.command('phone', { do: 'pause' })).toBe(404)
   })

   test('tells the other devices about a change in the library', async () => {
      const phone = await device('phone')
      const laptop = await device('laptop')
      await fetch(`${process.env.APP_URL}/api/my/books/war/rating`, {
         method: 'PUT',
         headers: { cookie: person.cookie, 'x-device': 'phone', 'content-type': 'application/json' },
         body: JSON.stringify({ value: 5 }),
      })
      await until(() => laptop.last('changed') !== undefined)
      expect(phone.last('changed')).toBeUndefined()
   })

   test('is private', async () => {
      const phone = await device('phone')
      const other = await device('phone-of-another', stranger)
      await phone.say({ claims: true, ms: 3000 })
      expect(await other.command('phone', { do: 'pause' })).toBe(404)
      expect(other.messages.some((message) => message.type === 'playback' && message.playback !== null)).toBe(false)
      expect(other.last('devices')?.devices.map(({ id }) => id)).toEqual(['phone-of-another'])
      expect(phone.last('command')).toBeUndefined()

      for (const [method, path] of [
         ['GET', '/events?device=x&name=x'],
         ['PUT', ''],
         ['PUT', '/alive'],
         ['DELETE', ''],
         ['POST', '/commands'],
      ] as const) {
         expect((await send(method, `/my/player${path}`)).status).toBe(401)
      }
   })
})

describe('the public page', () => {
   let reader: Person
   const nowOf = async (path = reader.id) => {
      const response = await send('GET', `/people/${path}/now`)
      return ((await response.json()) as { now: { doing: string; book: Record<string, unknown> } | null }).now
   }
   const turn = async (book: string) =>
      send('PUT', `/my/books/${book}/text`, { cookie: reader.cookie, body: { cfi: 'epubcfi(/6/2)', percent: 0.2 } })

   beforeAll(async () => {
      reader = await register('open reader', 'user')
      const file = { id: 'essay-text', bookId: 'essay', type: 'epub' as const, path: 'essay', name: 'essay', size: 1 }
      db.insert(books).values({ id: 'essay', title: 'essay' }).run()
      db.insert(files).values(file).run()
   })

   test('tells what the person listens to while it sounds, and nothing more', async () => {
      const phone = await device('phone', reader)
      expect(await nowOf()).toBeNull()
      await phone.say({ claims: true, ms: 60_000 })
      expect(await nowOf()).toEqual({
         doing: 'listening',
         book: { id: 'war', title: 'war', cover: null, coverRatio: null, authors: '', year: null, century: null },
      })
      await phone.say({ ms: 61_000, isPlaying: false })
      expect(await nowOf()).toBeNull()
   })

   test('tells what the person reads while the app is open and the last page is not old', async () => {
      const phone = await device('phone', reader)
      await turn('essay')
      expect(await nowOf()).toMatchObject({ doing: 'reading', book: { id: 'essay' } })

      // The sound is heard over an open page.
      await phone.say({ claims: true, ms: 1000 })
      expect((await nowOf())?.doing).toBe('listening')
      await phone.say({ ms: 2000, isPlaying: false })
      expect((await nowOf())?.doing).toBe('reading')

      const old = new Date(Date.now() - HOUR)
      db.update(textPlaces).set({ updatedAt: old }).where(eq(textPlaces.userId, reader.id)).run()
      expect(await nowOf()).toBeNull()

      await turn('essay')
      const laptop = await device('laptop', reader)
      phone.stop()
      await until(() => laptop.last('devices')?.devices.length === 1)
      expect((await nowOf())?.doing).toBe('reading')
      laptop.stop()
      for (let i = 0; i < 100 && (await nowOf()) !== null; i++) {
         await Bun.sleep(10)
      }
      expect(await nowOf()).toBeNull()
   })

   test('has nothing to tell of who is not there', async () => {
      expect(await nowOf(stranger.id)).toBeNull()
      expect((await send('GET', '/people/nobody/now')).status).toBe(404)
   })
})
