import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { HTTPException } from 'hono/http-exception'

export function refusal(status: ContentfulStatusCode, message: string): HTTPException {
   return new HTTPException(status, { message })
}

export function writeError(error: Error, c: Context): Response {
   if (error instanceof HTTPException) {
      return c.json({ message: error.message }, error.status)
   }
   console.error(error)
   return c.json({ message: 'Что-то сломалось на сервере' }, 500)
}

// found passes a row on, or tells the person there is none.
export function found<T>(row: T | undefined): T {
   if (row === undefined) {
      throw refusal(404, 'Такой страницы нет')
   }
   return row
}
