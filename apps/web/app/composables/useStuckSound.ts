import { useEventListener, useIntervalFn } from '@vueuse/core'
import { isPocketApp, ownDeviceName } from '~/lib/ownDevice'

// A speaker in another room starts a moment later than the sound does.
const PATIENCE = 6000
// A file over a slow network takes longer, and a new start would only cost it time.
const PATIENCE_LOADING = 15_000
// Who opens the app to see why it is silent should not wait that long.
const PATIENCE_AWAKE = 2000
// An iPhone leaves the sound to an app that is silent in the background for no longer than this.
const KEEPS_SOUND = 3000

interface Sound {
   audio: HTMLAudioElement
   // Loads the file anew and goes on from the same place.
   revive: () => void
   // The sound does not come: the player has to say so instead of showing that it plays.
   giveUp: () => void
}

const canLoseSound = () => isPocketApp() && !ownDeviceName().startsWith('Android')

// An iPhone takes the sound away from an app that is silent in the background, and does not always give it back: the audio
// says that it plays, without an error, and its time stands still (bugs 243258 and 295518 of WebKit). Only the file loaded
// anew plays again.
export function useStuckSound({ audio, revive, giveUp }: Sound) {
   let isStuck = false
   // Since when the app is silent in the background, zero when it is not.
   let silentSince = 0
   // The last look has found the sound playing. A phone sleeps between two looks, and what it has slept is not a standstill.
   let wasPlaying = false
   let isRevived = false
   let isAwake = false
   let place = 0
   let seenAt = 0
   let stillSince = 0
   // How many looks in a row the sound has moved by itself.
   let steps = 0

   // isLost says that the file has to be loaded anew before the next start.
   function isLost(): boolean {
      return isStuck || (silentSince > 0 && Date.now() - silentSince > KEEPS_SOUND)
   }

   function fallSilent(): void {
      silentSince = document.visibilityState === 'hidden' && canLoseSound() ? Date.now() : 0
   }

   function loadedAnew(): void {
      isStuck = false
      fallSilent()
   }

   function lookAfresh(): void {
      stillSince = Date.now()
      steps = 0
   }

   // hasMoved tells a sound that plays from one that stands. A jump to another place is neither.
   function hasMoved(): boolean {
      const now = Date.now()
      const moved = audio.currentTime - place
      const passed = ((now - seenAt) / 1000) * audio.playbackRate
      place = audio.currentTime
      seenAt = now
      if (moved === 0) {
         steps = 0
         return false
      }
      stillSince = now
      steps = moved > 0 && moved <= passed + 1 ? steps + 1 : 0
      return true
   }

   function patience(): number {
      if (isAwake) {
         return PATIENCE_AWAKE
      }
      return audio.readyState < audio.HAVE_FUTURE_DATA ? PATIENCE_LOADING : PATIENCE
   }

   function look(): void {
      if (audio.paused || audio.ended) {
         wasPlaying = false
         isRevived = false
         isAwake = false
         return
      }
      if (!wasPlaying) {
         wasPlaying = true
         hasMoved()
         lookAfresh()
         return
      }
      if (hasMoved()) {
         isAwake = false
         // One step may be the way to the place in a new file.
         isRevived &&= steps < 2
         return
      }
      const isLoading = audio.readyState < audio.HAVE_FUTURE_DATA
      if (Date.now() - stillSince < patience() || (isLoading && !navigator.onLine)) {
         return
      }
      if (!isRevived) {
         isRevived = true
         isAwake = false
         isStuck = true
         lookAfresh()
         revive()
      } else if (!isLoading) {
         isStuck = true
         giveUp()
      }
   }
   useIntervalFn(look, 1000)

   useEventListener(audio, 'play', () => {
      silentSince = 0
      lookAfresh()
   })
   useEventListener(audio, 'pause', () => {
      // The last look may be long ago: the timers of a page nobody sees are slow.
      isStuck ||= wasPlaying && !hasMoved() && Date.now() - stillSince > PATIENCE_AWAKE
      wasPlaying = false
      fallSilent()
   })
   useEventListener(document, 'visibilitychange', () => {
      isStuck = isLost()
      if (audio.paused) {
         fallSilent()
      } else if (document.visibilityState === 'visible') {
         isAwake = true
         isRevived = false
         lookAfresh()
      }
   })

   return { isLost, loadedAnew }
}
