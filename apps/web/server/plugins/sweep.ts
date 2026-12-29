import { sweepUploads } from '../features/files/disk'
import { sweepPictures } from '../features/files/service'

const DAY = 24 * 60 * 60 * 1000

function sweep(): void {
   sweepUploads()
   sweepPictures()
}

export default defineNitroPlugin((nitro) => {
   sweep()
   const timer = setInterval(sweep, DAY)
   nitro.hooks.hook('close', () => {
      clearInterval(timer)
   })
})
