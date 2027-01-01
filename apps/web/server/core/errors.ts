import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { Reason } from '../../shared/refusals'
import { HTTPException } from 'hono/http-exception'

class Refusal extends HTTPException {
   constructor(
      status: ContentfulStatusCode,
      readonly reason: Reason,
   ) {
      super(status, { message: reason.code })
   }
}

export const refusal = (status: ContentfulStatusCode, code: Reason['code'], values?: Reason['values']): HTTPException =>
   new Refusal(status, { code, ...(values && { values }) })

export const reasonOf = (error: unknown): Reason => (error instanceof Refusal ? error.reason : { code: 'broken' })

export function writeError(error: Error, c: Context): Response {
   if (error instanceof Refusal) {
      return c.json(error.reason, error.status)
   }
   if (error instanceof HTTPException) {
      return c.json({ message: error.message }, error.status)
   }
   console.error(error)
   return c.json(reasonOf(error), 500)
}

// A job outlives the request that started it, so its reason lies in the database as text.
export const writeReason = (error: unknown): string => JSON.stringify(reasonOf(error))

export function readReason(text: string): Reason {
   try {
      return JSON.parse(text) as Reason
   } catch {
      return reasonOf(undefined)
   }
}

// found passes a row on, or tells the person there is none.
export function found<T>(row: T | undefined): T {
   if (row === undefined) {
      throw refusal(404, 'notFound')
   }
   return row
}
