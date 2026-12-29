import { DetailedError } from 'hono/client'
import { PictureError } from '~/lib/image'

// The refusals of Better Auth come as codes.
const signInRefusals: Record<string, string> = {
   SESSION_NOT_FRESH: 'Для этого выйдите и войдите заново',
}

export const isMissing = (error: unknown): boolean => error instanceof DetailedError && error.statusCode === 404

// isRefusal tells an answer of the server from no answer at all: what it has refused it will not take tomorrow either. Who is
// signed out may sign in again, so that is not one.
export const isRefusal = (error: unknown): boolean =>
   error instanceof DetailedError && error.statusCode !== undefined && error.statusCode < 500 && error.statusCode !== 401

// errorText tells the person why an action failed, in the words of our API when it gave some.
export function errorText(error: unknown): string {
   if (error instanceof PictureError) {
      return error.message
   }
   if (error instanceof DetailedError) {
      const { data } = error.detail as { data?: { message?: unknown } }
      if (typeof data?.message === 'string') {
         return data.message
      }
   }
   const { code = '' } = (error as { error?: { code?: string } } | null)?.error ?? {}
   return signInRefusals[code] ?? 'Не получилось. Проверьте интернет и попробуйте ещё раз'
}
