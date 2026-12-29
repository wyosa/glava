import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { app } from '../app'

export default defineEventHandler(async (event) => {
   const response = await app.fetch(toWebRequest(event))
   const { res } = event.node

   res.statusCode = response.status
   for (const [name, value] of response.headers) {
      res.appendHeader(name, value)
   }
   if (response.body === null) {
      res.end()
      return
   }
   // Nitro would read a whole audio file into memory ahead of a slow phone; a pipeline waits for the phone.
   // A player drops requests all the time, and that is no failure.
   await pipeline(Readable.from(response.body), res).catch(() => {})
})
