// at is a moment of the clock for a time, and a moment of the book for the end of a chapter.
export interface Sleep {
   until: 'time' | 'chapter'
   at: number
}

// What one device of a person asks another one to do. The times are milliseconds from the beginning of the book.
export type Command =
   | { do: 'play' }
   | { do: 'pause' }
   // Go on here with what plays elsewhere.
   | { do: 'take' }
   | { do: 'goTo'; ms: number }
   | { do: 'skip'; ms: number }
   | { do: 'speed'; speed: number }
   | { do: 'sleep'; sleep: Sleep | null }

// One opened page is one device; the pages of one browser share its session.
export interface Device {
   id: string
   name: string
   session: string
}

export interface Place {
   bookId: string
   fileId: string
   ms: number
}

// What the person listens to, one for all the devices. The device holds the sound; nobody does after a restart of the server.
export interface Playback extends Place {
   isPlaying: boolean
   speed: number
   sleep: Sleep | null
   device: Pick<Device, 'id' | 'name'> | null
   // How long ago the place was true: the clocks of two devices never agree.
   age: number
}

export type Message =
   | { type: 'ping' }
   | { type: 'playback'; playback: Playback | null }
   | { type: 'devices'; devices: Device[] }
   | { type: 'command'; command: Command }
   // Another device has changed a book or a rating.
   | { type: 'changed' }

// A device that plays tells its place this often. After three misses it has lost the network or is gone.
export const TELL_EVERY = 5000
export const SILENCE = 3 * TELL_EVERY
// The server says something at least this often, and every device answers.
export const PING_EVERY = 15_000
