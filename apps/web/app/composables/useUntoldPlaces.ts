import { useLocalStorage } from '@vueuse/core'
import { useDevices } from '~/composables/useDevices'
import { isRefusal } from '~/lib/errors'
import { without } from '~/lib/records'

export interface Untold {
   bookId: string
   fileId: string
   ms: number
   speed: number
   at: number
}

// The places by their books. An older version of the app kept only the last one.
function readUntold(text: string): Record<string, Untold> {
   const places = JSON.parse(text) as Record<string, Untold> | Untold | null
   if (places === null) {
      return {}
   }
   return typeof places.bookId === 'string' ? { [places.bookId]: places as Untold } : (places as Record<string, Untold>)
}

// The places in recordings this device has not told the server yet, one of every book; useUntoldPages keeps the pages. They
// outlive a page that crashes and a phone without a network.
export const useUntoldPlaces = defineStore('untold-places', () => {
   const devices = useDevices()
   // Every tab reads only what was there before it.
   const places = useLocalStorage<Record<string, Untold>>(
      'player-untold',
      {},
      { serializer: { read: readUntold, write: (all) => JSON.stringify(all) }, listenToStorageChanges: false },
   )
   // What the player no longer holds and has to be told on its own. The last one goes last: it is the book that stays in
   // the player.
   let left = Object.values(places.value).sort((a, b) => a.at - b.at)

   function keep(place: Untold): void {
      places.value = { ...places.value, [place.bookId]: place }
   }

   function forget(bookId: string): void {
      places.value = without(places.value, bookId)
   }

   // leave is for a book that has gone out of the player before the network came back, and take for one that is in it again.
   function leave(place: Untold): void {
      left = [...left.filter(({ bookId }) => bookId !== place.bookId), place]
   }
   function take(bookId: string): Untold | undefined {
      left = left.filter((place) => place.bookId !== bookId)
      return places.value[bookId]
   }

   const isWaiting = () => left.length > 0

   // tellNext hands over the places that wait, a book at a time: the player hears every answer and asks for the next one.
   // It answers whether the server has refused.
   async function tellNext(): Promise<boolean> {
      const [first] = left
      if (first === undefined) {
         return false
      }
      left = left.slice(1)
      const { at, ...place } = first
      const forgetFirst = () => {
         if (places.value[place.bookId]?.at === at) {
            forget(place.bookId)
         }
      }
      const word = { ...place, age: Date.now() - at, isPlaying: false, sleep: null, keep: true, claims: true, continues: false }
      try {
         const answer = await devices.report(word)
         forgetFirst()
         devices.playback = answer
         return false
      } catch (reason) {
         if (isRefusal(reason)) {
            forgetFirst()
            return true
         }
         left = [first, ...left]
         return false
      }
   }

   return { places, keep, forget, leave, take, isWaiting, tellNext }
})
