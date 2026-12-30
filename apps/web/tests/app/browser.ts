import process from 'node:process'
import * as pinia from 'pinia'
import * as vue from 'vue'

// What the player and the reader need of a browser. It comes before anything of the app, see page.ts: libraries look for a
// window only once.

const ORIGIN = process.env.APP_URL ?? ''
const realFetch = globalThis.fetch

// The network between this browser and the server. The last answers stay in the cache, as the service worker keeps them.
export const network = {
   isOn: true,
   // An answer in place of the one of the server.
   status: 0,
   cookie: '',
}
const cache = new Map<string, string>()

async function reach(input: string | URL | Request, init: RequestInit = {}): Promise<Response> {
   const path = String(input)
   if (!path.startsWith('/')) {
      return realFetch(input, init)
   }
   const isRead = (init.method ?? 'GET') === 'GET'
   if (!network.isOn) {
      const old = cache.get(path)
      if (isRead && old !== undefined) {
         return new Response(old, { headers: { 'content-type': 'application/json' } })
      }
      throw new TypeError('Failed to fetch')
   }
   if (network.status > 0) {
      return new Response('', { status: network.status })
   }
   const headers = new Headers(init.headers)
   headers.set('cookie', network.cookie)
   headers.set('origin', ORIGIN)
   const response = await realFetch(ORIGIN + path, { ...init, headers })
   if (isRead && response.ok && response.headers.get('content-type')?.includes('json') === true) {
      cache.set(path, await response.clone().text())
   }
   return response
}

const buttons = new Map<string, () => void>()
// What the locked screen knows. Safari writes the state here for every audio that starts or stops.
export const screen = {
   playbackState: 'none',
   setActionHandler: (name: string, handler: () => void) => buttons.set(name, handler),
   setPositionState: () => undefined,
}
const audios: FakeAudio[] = []
let touches = 0

// The sound runs only when a test says so, see play.
class FakeAudio extends EventTarget {
   paused = true
   ended = false
   currentTime = 0
   error = null
   playbackRate = 1
   defaultPlaybackRate = 1
   volume = 1
   readyState = 4
   HAVE_FUTURE_DATA = 3
   loads = 0
   loop = false
   #src = ''

   constructor(address = '') {
      super()
      this.#src = address
      audios.push(this)
   }

   // The iPhone shows the audio that was touched last.
   touchedAt = 0
   #touch(): void {
      touches += 1
      this.touchedAt = touches
   }

   get src(): string {
      return this.#src
   }

   set src(address: string) {
      this.#src = address
      this.loads += 1
      this.currentTime = 0
      this.paused = true
      setTimeout(() => this.dispatchEvent(new Event('loadedmetadata')))
   }

   load(): void {}
   removeAttribute(): void {
      this.#src = ''
   }

   async play(): Promise<void> {
      this.#touch()
      this.paused = false
      return new Promise((resolve) => {
         setTimeout(() => {
            screen.playbackState = 'playing'
            this.dispatchEvent(new Event('play'))
            this.dispatchEvent(new Event('playing'))
            resolve()
         }, 5)
      })
   }

   pause(): void {
      this.#touch()
      if (!this.paused) {
         this.paused = true
         screen.playbackState = 'paused'
         setTimeout(() => this.dispatchEvent(new Event('pause')))
      }
   }
}

// The player holds two of them: the book, and the silence of a pause.
const isSilence = ({ src }: FakeAudio) => src.startsWith('blob:')
const bookSound = () => audios.findLast((audio) => !isSilence(audio))
export const silence = () => audios.findLast(isSilence)
export const isBookOnScreen = () => (bookSound()?.touchedAt ?? 0) > (silence()?.touchedAt ?? 0)

// playFor lets the sound of the app run on by so many seconds at once.
export function playFor(seconds: number): void {
   const audio = bookSound()
   if (audio?.paused === false) {
      audio.currentTime += seconds
      audio.dispatchEvent(new Event('timeupdate'))
   }
}

// loads counts how many times the app has given a file to its sound.
export const loads = () => bookSound()?.loads ?? 0

// press is a button on the locked screen or on the earphones.
export function press(button: 'play' | 'pause'): void {
   buttons.get(button)?.()
}

class FakeEventSource {
   static CLOSED = 2
   readyState = 1
   onmessage?: (event: { data: string }) => void
   onopen?: () => void
   #line = new AbortController()

   constructor(path: string) {
      void this.#listen(path).catch(() => undefined)
   }

   async #listen(path: string): Promise<void> {
      const { body } = await reach(path, { signal: this.#line.signal })
      this.onopen?.()
      let rest = ''
      for await (const bytes of body!.pipeThrough(new TextDecoderStream())) {
         const parts = (rest + bytes).split('\n\n')
         rest = parts.pop() ?? ''
         for (const part of parts.filter(() => network.isOn)) {
            this.onmessage?.({ data: part.replace(/^data: /, '') })
         }
      }
   }

   close(): void {
      this.readyState = FakeEventSource.CLOSED
      this.#line.abort()
   }
}

const kept = new Map<string, string>()
const storage = {
   getItem: (key: string) => kept.get(key) ?? null,
   setItem: (key: string, value: string) => kept.set(key, value),
   removeItem: (key: string) => kept.delete(key),
}
const events = new EventTarget()
const document = Object.assign(new EventTarget(), { visibilityState: 'visible' })

Object.assign(globalThis, {
   // What Nuxt imports by itself.
   ...vue,
   defineStore: pinia.defineStore,
   createError: (error: object) => Object.assign(new Error('Nuxt'), error),
   window: globalThis,
   document,
   addEventListener: events.addEventListener.bind(events),
   removeEventListener: events.removeEventListener.bind(events),
   dispatchEvent: events.dispatchEvent.bind(events),
   localStorage: storage,
   // Libraries ask whether a storage is the real one.
   Storage: class {},
   matchMedia: () => ({ matches: true }),
   fetch: Object.assign(reach, { preconnect: realFetch.preconnect }),
   EventSource: FakeEventSource,
   Audio: FakeAudio,
   MediaMetadata: class {},
})
Object.defineProperty(navigator, 'mediaSession', { value: screen })

function show(visibilityState: 'visible' | 'hidden'): void {
   document.visibilityState = visibilityState
   document.dispatchEvent(new Event('visibilitychange'))
}
// lock and wake are what a phone does with the page when somebody locks and unlocks it.
export const lock = () => {
   show('hidden')
}
export const wake = () => {
   show('visible')
}
