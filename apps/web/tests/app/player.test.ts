import type { Book } from '../../app/lib/types'
import { beforeAll, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { db } from '../../server/core/db'
import { books, files } from '../../server/core/schema'
import { register, send } from '../client'
import { network, playFor, wake } from './browser'
import { mount } from './mount'
import { useDevices, usePlayer, useTextPosition, useUntoldPages } from './page'

const HOUR = 3_600_000
let cookie = ''

beforeAll(async () => {
   ;({ cookie } = await register('phone and laptop', 'user'))
   network.cookie = cookie
   for (const id of ['road', 'river', 'field', 'letter']) {
      db.insert(books).values({ id, title: id }).run()
      db.insert(files)
         .values({ id: `${id}-1`, bookId: id, type: 'audio', path: id, name: id, size: 1, durationMs: HOUR })
         .run()
   }
   for (const [position, id] of ['letter-first', 'letter-second'].entries()) {
      db.insert(files).values({ id, bookId: 'letter', type: 'epub', path: id, name: id, size: 1, position }).run()
   }
})

const bookOf = async (id: string) => (await (await send('GET', `/books/${id}`, { cookie })).json()) as Book
const savedMs = async (id: string) => (await bookOf(id)).progress?.audioMs

let n = 0
// The other device of the person says where its sound is.
async function onPhone(bookId: string, ms: number, isPlaying: boolean): Promise<void> {
   n += 1
   const sound = { bookId, fileId: `${bookId}-1`, ms, age: 0, isPlaying, speed: 1, sleep: null }
   await send('PUT', '/my/player', { cookie, body: { ...sound, n, keep: false, claims: true, continues: false } })
   await Bun.sleep(30)
}

async function openPlayer(id: string, at?: number) {
   const { value: player } = mount(usePlayer)
   player.connect()
   await Bun.sleep(30)
   player.open(await bookOf(id), at)
   await Bun.sleep(50)
   return player
}

test('the place from before another device took the sound does not come back', async () => {
   const player = await openPlayer('road', 100_000)
   playFor(1)
   await onPhone('road', 200_000, true)
   await onPhone('road', 2_400_000, false)
   await onPhone('river', 1000, false)
   expect(player.book?.id).toBe('river')

   player.open(await bookOf('road'))
   await Bun.sleep(50)
   expect(player.position).toBe(2_400_000)
   expect(await savedMs('road')).toBe(2_400_000)
   await player.leave()
})

test('what was heard without a network reaches the server, though the player was closed', async () => {
   const player = await openPlayer('river', 100_000)
   network.isOn = false
   playFor(2000)
   player.close()
   await Bun.sleep(30)
   expect(player.book).toBeUndefined()

   network.isOn = true
   useDevices().connect()
   await Bun.sleep(100)
   expect(await savedMs('river')).toBe(2_100_000)
   expect(player.position).toBe(2_100_000)
})

test('a book left without a network keeps its place while another one plays', async () => {
   const player = await openPlayer('river', 100_000)
   network.isOn = false
   playFor(3000)
   await Bun.sleep(30)
   network.isOn = true
   const field = await bookOf('field')
   network.isOn = false
   player.open(field, 50_000)
   await Bun.sleep(30)

   network.isOn = true
   useDevices().connect()
   playFor(10)
   playFor(1)
   await Bun.sleep(100)
   expect(await savedMs('river')).toBe(3_100_000)
   expect([player.book?.id, useDevices().playback?.bookId]).toEqual(['field', 'field'])
   await player.leave()
})

test('a recording replaced while the book is in the player starts anew', async () => {
   const player = await openPlayer('road', 100_000)
   playFor(1)
   db.delete(files).where(eq(files.id, 'road-1')).run()
   db.insert(files)
      .values({ id: 'road-2', bookId: 'road', type: 'audio', path: 'road', name: 'road', size: 1, durationMs: 2 * HOUR })
      .run()
   player.open(await bookOf('road'))
   await Bun.sleep(50)
   expect([player.duration, player.position, player.isPlaying]).toEqual([2 * HOUR, 0, true])
   await player.leave()
})

test('a timer that ran out in a pause does not stop the next start', async () => {
   const player = await openPlayer('field', 0)
   player.setSleep({ until: 'time', at: Date.now() + 50 })
   player.pause()
   await Bun.sleep(80)
   player.play()
   await Bun.sleep(30)
   playFor(1)
   await Bun.sleep(30)
   expect(player.isPlaying).toBe(true)

   player.setSleep({ until: 'time', at: Date.now() - 1 })
   playFor(1)
   await Bun.sleep(30)
   expect(player.isPlaying).toBe(false)
   await player.leave()
})

const readOnPhone = async (cfi: string, percent: number, textId = 'letter-first') =>
   send('PUT', '/my/books/letter/text', { cookie, body: { textId, cfi, percent, age: 0 } })
const openReader = (textId: string, turned: string[] = []) =>
   mount(() => useTextPosition('letter', textId, async (cfi) => Promise.resolve(turned.push(cfi))))

test('an old answer from the cache does not turn the page back, and a new one does', async () => {
   await readOnPhone('yesterday', 0.1)
   const turned: string[] = []
   const { value: reader, unmount } = openReader('letter-first', turned)
   const pages = useUntoldPages()
   await Bun.sleep(80)
   expect(reader.start.value).toBe('yesterday')
   reader.save('yesterday, as it fits this screen', 0.1)

   reader.save('today', 0.2)
   await pages.send('letter')
   network.isOn = false
   reader.save('in the tunnel', 0.3)
   useDevices().refreshBooks()
   wake()
   await Bun.sleep(80)
   expect(turned).toEqual([])
   expect(pages.lastOf('letter')?.cfi).toBe('in the tunnel')

   network.isOn = true
   await pages.send('letter')
   await readOnPhone('on the phone', 0.5)
   useDevices().refreshBooks()
   await Bun.sleep(80)
   expect(turned).toEqual(['on the phone'])

   // Another text has pages of its own.
   await readOnPhone('in the second', 0.1, 'letter-second')
   useDevices().refreshBooks()
   await Bun.sleep(80)
   expect(turned).toEqual(['on the phone'])
   unmount()
})

test('two texts read without a network keep a page each', async () => {
   const pages = useUntoldPages()
   const first = openReader('letter-first')
   await Bun.sleep(80)
   expect(first.value.start.value).toBe('on the phone')
   network.isOn = false
   first.value.save('on the phone, as it fits', 0.5)
   first.value.save('first in the tunnel', 0.6)
   first.unmount()
   const second = openReader('letter-second')
   await Bun.sleep(80)
   second.value.save('in the second, as it fits', 0.1)
   second.value.save('second in the tunnel', 0.2)
   second.unmount()
   const again = openReader('letter-first')
   await Bun.sleep(80)
   expect(again.value.start.value).toBe('first in the tunnel')
   again.unmount()

   network.isOn = true
   await pages.sendAll()
   const { progress } = await bookOf('letter')
   expect(progress).toMatchObject({ lastTextId: 'letter-second', percent: 0.2 })
   expect(progress?.texts.map(({ cfi }) => cfi)).toEqual(['first in the tunnel', 'second in the tunnel'])
   expect(pages.pages).toEqual({})
})

test('a page waits until the server takes it, and is let go when the book is gone', async () => {
   const pages = useUntoldPages()
   const page = { bookId: 'gone', cfi: 'page', percent: 0.3, at: Date.now() }
   pages.keep(page)
   for (const status of [401, 502]) {
      network.status = status
      await pages.sendAll()
      expect(pages.pages.gone).toEqual(page)
   }
   network.status = 0
   await pages.sendAll()
   expect(pages.pages.gone).toBeUndefined()
})
