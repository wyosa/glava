import { sweepUploads } from '../features/files/disk'

const DAY = 24 * 60 * 60 * 1000

export default defineNitroPlugin((nitro) => {
   sweepUploads()
   const timer = setInterval(sweepUploads, DAY)
   nitro.hooks.hook('close', () => {
      clearInterval(timer)
   })
})
