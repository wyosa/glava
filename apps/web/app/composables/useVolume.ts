import { useLocalStorage } from '@vueuse/core'

// useVolume keeps how loud this device plays.
export function useVolume(audio: HTMLAudioElement) {
   // A phone and a tablet have buttons for the volume; iOS even ignores what a page sets.
   const canSetVolume = matchMedia('(hover: hover)').matches
   const volume = useLocalStorage('player-volume', 1)
   // What the sound comes back to after a mute.
   const keptVolume = useLocalStorage('player-kept-volume', volume.value > 0 ? volume.value : 1)

   // keepVolume takes only what the person stopped at: a slider on its way to zero passes volumes nobody chose.
   function keepVolume(chosen: number): void {
      if (chosen > 0) {
         keptVolume.value = chosen
      }
   }

   function toggleMute(): void {
      keepVolume(volume.value)
      volume.value = volume.value > 0 ? 0 : keptVolume.value
   }

   watchEffect(() => {
      // A volume saved while the slider was there must not leave a phone silent.
      audio.volume = canSetVolume ? volume.value : 1
   })

   return { canSetVolume, volume, keepVolume, toggleMute }
}
