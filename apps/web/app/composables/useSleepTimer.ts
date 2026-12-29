import type { Sleep } from '#shared/player'

// useSleepTimer says when the sound has to stop: after a while or at the end of a chapter. The player stops it.
export function useSleepTimer() {
   const sleep = shallowRef<Sleep>()
   const sleepLeft = ref(0)

   function changeSleep(next: Sleep | undefined): void {
      sleep.value = next
      sleepLeft.value = next?.until === 'time' ? next.at - Date.now() : 0
   }

   // A timer that ran out while the sound was paused would stop it again at once.
   function dropPastSleep(): void {
      if (sleep.value?.until === 'time' && sleep.value.at <= Date.now()) {
         changeSleep(undefined)
      }
   }

   // isTimeToSleep takes the timer off when its moment has come.
   function isTimeToSleep(position: number): boolean {
      if (sleep.value === undefined) {
         return false
      }
      const { until, at } = sleep.value
      if (until === 'time') {
         sleepLeft.value = at - Date.now()
      }
      const isOver = (until === 'time' ? Date.now() : position) >= at
      if (isOver) {
         changeSleep(undefined)
      }
      return isOver
   }

   return { sleep, sleepLeft, changeSleep, dropPastSleep, isTimeToSleep }
}
