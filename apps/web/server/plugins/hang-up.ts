import process from 'node:process'
import { hangUp } from '../features/player/service'

// The lines of the devices never end by themselves, and a server told to stop would wait for them for half a minute.
export default defineNitroPlugin(() => {
   process.once('SIGTERM', hangUp)
   process.once('SIGINT', hangUp)
})
