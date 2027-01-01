import type { Command, Device, Message, Place, Playback } from '../../../shared/player'
import type { TextAnswer, TextNews } from '../library/service'
import { PING_EVERY, SILENCE, TELL_EVERY } from '../../../shared/player'
import { refusal } from '../../core/errors'
import { findPlace, findTurnedBook, hasRecording, linksToRead, saveAudioPosition, saveTextPosition } from '../library/service'
import { findPlayer, savePlayer } from './store'

// A device that leaves without a goodbye, a phone that fell asleep for one, misses two pings.
const GONE = 2.5 * PING_EVERY
// A line that breaks for a moment comes back sooner than this.
const BACK_WITHIN = 3000
const LATE = 1.5 * TELL_EVERY
// The app is silent between two pages, and a large screen holds several minutes of slow reading.
const ON_ONE_PAGE = 10 * 60_000

interface Held extends Omit<Playback, 'age'> {
   // When the place was true, by the clock of the server.
   at: number
   // The number of the report it came with: requests overtake each other.
   n: number
}

interface Connection {
   device: Device
   aliveAt: number
   send: (message: Message) => void
   end: () => void
}

// The devices of one person and what plays on one of them. It lives in memory: after a restart the devices come back
// by themselves, and the book and the place come from the database.
interface Room {
   connections: Map<string, Connection>
   held: Held | null
   silence?: ReturnType<typeof setTimeout>
}

export interface Report extends Omit<Playback, 'device'> {
   n: number
   // The place left behind goes to the history.
   keep: boolean
   // The sound moves to this device. Without it only the device that holds the sound is heard.
   claims: boolean
   // The person goes on from where they stopped, and the server knows better where that was.
   continues: boolean
}

const rooms = new Map<string, Room>()

function lastPlace(userId: string, bookId: string): (Place & { at: number }) | undefined {
   const place = findPlace(userId, bookId)
   return place === undefined || place.fileId === null
      ? undefined
      : { bookId, fileId: place.fileId, ms: place.ms ?? 0, at: place.updatedAt.getTime() }
}

function restore(userId: string): Held | null {
   const { bookId = null, speed = 1 } = findPlayer(userId) ?? {}
   const place = bookId === null ? undefined : lastPlace(userId, bookId)
   return place === undefined ? null : { ...place, speed, isPlaying: false, sleep: null, device: null, n: 0 }
}

function roomOf(userId: string): Room {
   const room = rooms.get(userId) ?? { connections: new Map<string, Connection>(), held: restore(userId) }
   rooms.set(userId, room)
   return room
}

function show(held: Held | null): Playback | null {
   if (held === null) {
      return null
   }
   const { bookId, fileId, ms, isPlaying, speed, sleep, device, at } = held
   return { bookId, fileId, ms, isPlaying, speed, sleep, device, age: Date.now() - at }
}

function tell(room: Room, message: Message, except?: string): void {
   for (const { device, send } of room.connections.values()) {
      if (device.id !== except) {
         send(message)
      }
   }
}

function hold(room: Room, held: Held | null, except?: string): void {
   room.held = held
   waitForWord(room, SILENCE)
   tell(room, { type: 'playback', playback: show(held) }, except)
}

// waitForWord stops a sound nobody tells about any more. It stops at the last word: hearing a few seconds again is better
// than missing them.
function waitForWord(room: Room, within: number): void {
   clearTimeout(room.silence)
   const { held } = room
   if (held?.isPlaying === true) {
      room.silence = setTimeout(() => {
         hold(room, { ...held, isPlaying: false })
      }, within)
   }
}

function tellDevices(room: Room): void {
   tell(room, { type: 'devices', devices: [...room.connections.values()].map(({ device }) => device) })
}

// enter connects a device; what it returns takes the device out again.
export function enter(userId: string, device: Device, send: Connection['send'], end: () => void): () => void {
   const room = roomOf(userId)
   const connection = { device, send, end, aliveAt: Date.now() }
   const timer = setInterval(() => {
      if (Date.now() - connection.aliveAt > GONE) {
         end()
      } else {
         send({ type: 'ping' })
      }
   }, PING_EVERY)
   room.connections.set(device.id, connection)
   send({ type: 'playback', playback: show(room.held) })
   tellDevices(room)

   return () => {
      clearInterval(timer)
      // The same device may be back already, over a new connection.
      if (room.connections.get(device.id) === connection) {
         room.connections.delete(device.id)
         tellDevices(room)
         if (room.held?.device?.id === device.id) {
            waitForWord(room, BACK_WITHIN)
         }
      }
   }
}

// hangUp ends every line: a device comes back by itself, over a new one.
export function hangUp(): void {
   for (const { connections } of rooms.values()) {
      connections.forEach(({ end }) => {
         end()
      })
   }
}

export function markAlive(userId: string, deviceId: string): void {
   const connection = roomOf(userId).connections.get(deviceId)
   if (connection !== undefined) {
      connection.aliveAt = Date.now()
   }
}

// isLate: the word is from the time without a network, and it is not about what the device holds now.
const isLate = (held: Held | null, deviceId: string, { age, bookId }: Report): boolean =>
   age > 0 && (held?.device?.id !== deviceId || held.bookId !== bookId)

// saveLate takes in what a device heard without a network. It says whether that is now the last place of the person: they
// may have listened elsewhere since, or to another book, and then only that other book can gain by it.
function saveLate(userId: string, deviceId: string, held: Held | null, { age, ...news }: Report): boolean {
   const at = Date.now() - age
   if (at <= (lastPlace(userId, news.bookId)?.at ?? 0)) {
      return false
   }
   // What a device said before it lost the network does not count against its own later word.
   const isOver = held !== null && (!held.isPlaying || held.device?.id === deviceId)
   const isLast = held === null || (isOver && held.at <= at)
   if (!isLast && held.bookId !== news.bookId) {
      saveAudioPosition(userId, news.bookId, { ...news, at: new Date(at) })
   }
   return isLast
}

// reached is where the sound is by now. A device that is late with its word may be gone: then its last one is all there is
// to know.
function reached({ held, connections }: Room): Place | undefined {
   if (held === null) {
      return undefined
   }
   const elapsed = Date.now() - held.at
   const isOnLine = held.device !== null && connections.has(held.device.id) && elapsed < LATE
   const passed = held.isPlaying && isOnLine ? elapsed * held.speed : 0
   return { bookId: held.bookId, fileId: held.fileId, ms: Math.round(held.ms + passed) }
}

// isHeard: only the device that holds the sound speaks, until another one claims it. Requests may overtake each other.
function isHeard(held: Held | null, deviceId: string, { n, claims }: Report): boolean {
   if (held === null || held.device === null) {
      return true
   }
   return held.device.id === deviceId ? n > held.n : claims
}

// placeOf is where the sound is from now on: at the place the device names, or at the one the person stopped at. The room
// may remember a recording that somebody has replaced since.
function placeOf(userId: string, room: Room, { bookId, fileId, ms, continues }: Report): Place {
   const last = room.held?.bookId === bookId ? reached(room) : lastPlace(userId, bookId)
   return continues && last !== undefined && hasRecording(bookId, last.fileId) ? last : { bookId, fileId, ms }
}

// report takes in what a device says about its sound and answers with what is true for all of them.
export function report(userId: string, deviceId: string, news: Report): Playback | null {
   const room = roomOf(userId)
   const { held } = room
   if (!isHeard(held, deviceId, news) || (isLate(held, deviceId, news) && !saveLate(userId, deviceId, held, news))) {
      return show(held)
   }

   const { keep, isPlaying, speed, sleep, n } = news
   const { bookId, fileId, ms } = placeOf(userId, room, news)
   const at = Date.now() - news.age
   saveAudioPosition(userId, bookId, { fileId, ms, keep, isPlaying, at: new Date(at) })
   if (held?.bookId !== bookId || held.speed !== speed) {
      savePlayer(userId, { bookId, speed })
   }
   const device = { id: deviceId, name: room.connections.get(deviceId)?.device.name ?? '' }
   hold(room, { bookId, fileId, ms, isPlaying, speed, sleep, device, at, n }, deviceId)
   return show(room.held)
}

// saveReading takes in the page the person has turned to. It is the place of the sound too when the recording is linked to
// the text, so what waits in the player moves along, and no device holds it any more. While the sound goes on, the sound is
// the place, and a page turned meanwhile is only a look aside.
export function saveReading(userId: string, bookId: string, news: TextNews): TextAnswer {
   const room = roomOf(userId)
   const held = room.held?.bookId === bookId ? room.held : null
   if (held?.isPlaying === true && linksToRead(bookId, news).length > 0) {
      return { isTaken: false }
   }
   const answer = saveTextPosition(userId, bookId, news)
   if (held !== null && answer.isTaken && answer.voice !== null) {
      hold(room, { ...held, ...answer.voice, device: null, sleep: null, at: Date.now() })
   }
   return answer
}

interface Activity {
   doing: 'listening' | 'reading'
   bookId: string
}

// activityOf tells what the person is at right now: the sound goes on, or a page was turned not long ago and the app is
// still open somewhere. Anybody on the internet may ask, so it only looks and opens no room.
export function activityOf(userId: string): Activity | undefined {
   const room = rooms.get(userId)
   if (room?.held?.isPlaying === true) {
      return { doing: 'listening', bookId: room.held.bookId }
   }
   const isHere = room !== undefined && room.connections.size > 0
   const bookId = isHere ? findTurnedBook(userId, new Date(Date.now() - ON_ONE_PAGE)) : undefined
   return bookId === undefined ? undefined : { doing: 'reading', bookId }
}

// close empties the player on all the devices, unless one of them plays: a late click must not stop it.
export function close(userId: string, deviceId: string): void {
   const room = roomOf(userId)
   if (room.held !== null && !room.held.isPlaying) {
      savePlayer(userId, { bookId: null })
      hold(room, null, deviceId)
   }
}

export function command(userId: string, deviceId: string, asked: Command): void {
   const connection = roomOf(userId).connections.get(deviceId)
   if (connection === undefined) {
      throw refusal(404, 'deviceGone')
   }
   connection.send({ type: 'command', command: asked })
}

export function announceChange(userId: string, deviceId?: string): void {
   tell(roomOf(userId), { type: 'changed' }, deviceId)
}
