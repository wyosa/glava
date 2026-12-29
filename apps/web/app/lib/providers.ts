import type { Component } from 'vue'
import type { Provider } from '#shared/providers'
import type { MessageKey } from '~/lib/i18n'
import { IconBrandGithubFilled, IconBrandGoogleFilled, IconBrandTelegram, IconTool } from '@tabler/icons-vue'
import { isMessage, t } from '~/lib/i18n'

export const providerNames: Record<Provider, string> = {
   google: 'Google',
   telegram: 'Telegram',
   github: 'GitHub',
   dev: 'Local sign-in',
}

export const providerIcons: Record<Provider, Component> = {
   google: IconBrandGoogleFilled,
   telegram: IconBrandTelegram,
   github: IconBrandGithubFilled,
   dev: IconTool,
}

// The code of the server for an account no admin has approved yet.
export const WAITING = 'approval_pending'

// failureText explains the code a provider or the server has put into the address. unknown is for a code without words.
export function failureText(code: unknown, unknown: MessageKey = 'failures.signIn'): string {
   if (typeof code !== 'string') {
      return ''
   }
   const key = `failures.codes.${code}`
   return t(isMessage(key) ? key : unknown)
}
