import type { Reason } from '#shared/refusals'
import { DetailedError } from 'hono/client'
import { isMessage, t } from '~/lib/i18n'
import { PictureError } from '~/lib/image'

export const isMissing = (error: unknown): boolean => error instanceof DetailedError && error.statusCode === 404

// isRefusal tells an answer of the server from no answer at all: what it has refused it will not take tomorrow either. Who is
// signed out may sign in again, so that is not one.
export const isRefusal = (error: unknown): boolean =>
   error instanceof DetailedError && error.statusCode !== undefined && error.statusCode < 500 && error.statusCode !== 401

export const reasonText = ({ code, values }: Reason): string => t(`refusals.${code}`, values)

// An answer may come from something else than our API, or from one newer than this app.
function isReason(data: unknown): data is Reason {
   const { code } = (data ?? {}) as { code?: unknown }
   return typeof code === 'string' && isMessage(`refusals.${code}`)
}

// The refusal of an upload comes as text.
export function uploadRefusal(body: string): string {
   try {
      const data: unknown = JSON.parse(body)
      return isReason(data) ? reasonText(data) : t('errors.failed')
   } catch {
      return t('errors.failed')
   }
}

// errorText tells the person why an action failed, in the words for the code when our API or Better Auth gave one.
export function errorText(error: unknown): string {
   if (error instanceof PictureError) {
      return error.message
   }
   if (error instanceof DetailedError) {
      const { data } = error.detail as { data?: unknown }
      if (isReason(data)) {
         return reasonText(data)
      }
   }
   const { code = '' } = (error as { error?: { code?: string } } | null)?.error ?? {}
   const key = `failures.codes.${code}`
   return isMessage(key) ? t(key) : t('errors.failed')
}
