import { storage } from '../core/storage'
import { learnCovers, sweepPictures } from '../features/files/images'

const DAY = 24 * 60 * 60 * 1000

function sweep(): void {
   storage.sweepUploads()
   sweepPictures().catch(console.error)
}

export default defineNitroPlugin((nitro) => {
   learnCovers().catch(console.error)
   // What was on the disk before S3, and what did not get there last time.
   storage.moveOut()
   sweep()
   const timer = setInterval(sweep, DAY)
   nitro.hooks.hook('close', () => {
      clearInterval(timer)
   })
})
