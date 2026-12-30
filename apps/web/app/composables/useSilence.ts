import { createEventHook, useEventListener } from '@vueuse/core'
import { isApplePocketApp } from '~/lib/ownDevice'
import { silentSound } from '~/lib/silence'

// How long a pause can be ended on the locked screen. The silence costs the battery a little, so it is not endless.
const AWAKE_FOR = 30 * 60_000
// Taking off the second earphone right after the first one is a pause again, not a wish to go on.
const SAME_PAUSE = 3000

// An iPhone puts an app to sleep about ten seconds after its sound has stopped, and the button on the locked screen does not
// reach it any more: the screen shows that the book plays, and nothing is heard. So during a pause a second audio plays
// silence, and the app stays awake.
export function useSilence(audio: HTMLAudioElement) {
   let silence: HTMLAudioElement | undefined
   // Since when the app is kept awake, zero when it is not.
   let since = 0
   const changes = createEventHook()

   function create(): HTMLAudioElement {
      const sound = new Audio(URL.createObjectURL(silentSound()))
      sound.loop = true
      // The timers of a page nobody sees are slow, and this event comes as long as there is a sound.
      useEventListener(sound, 'timeupdate', () => {
         if (Date.now() - since > AWAKE_FOR) {
            letSleep()
         }
      })
      // Another app or a call has taken the sound. Without a word of ours the silence would come back after it and push that
      // app off the locked screen.
      useEventListener(sound, 'pause', () => {
         if (sound.paused) {
            letSleep()
         }
      })
      useEventListener(sound, ['playing', 'pause', 'timeupdate'], () => void changes.trigger())
      return sound
   }

   // keepAwake has to come before the pause of the book, within the same press: the locked screen shows the audio a person has
   // touched last, and that has to be the book.
   function keepAwake(): void {
      if (isApplePocketApp()) {
         silence ??= create()
         since = Date.now()
         // Without the silence the app falls asleep, and the book starts again when the app is open.
         silence.play().catch(letSleep)
      }
   }

   function letSleep(): void {
      since = 0
      silence?.pause()
   }

   // While the silence plays, the button of the earphones says «pause» though the book is paused already.
   const meansPlay = () => since > 0 && Date.now() - since > SAME_PAUSE

   useEventListener(audio, 'playing', letSleep)

   return { keepAwake, letSleep, meansPlay, onSilence: changes.on }
}
