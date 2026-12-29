import type { Component } from 'vue'
import type { Provider } from '#shared/providers'
import { IconBrandGithubFilled, IconBrandGoogleFilled, IconBrandTelegram, IconTool } from '@tabler/icons-vue'

export const providerNames: Record<Provider, string> = {
   google: 'Google',
   telegram: 'Telegram',
   github: 'GitHub',
   dev: 'Локальный вход',
}

export const providerIcons: Record<Provider, Component> = {
   google: IconBrandGoogleFilled,
   telegram: IconBrandTelegram,
   github: IconBrandGithubFilled,
   dev: IconTool,
}

const failures: Record<string, string> = {
   invite_required: 'Такого аккаунта нет. Новый можно создать только по приглашению',
   banned: 'Доступ закрыт. Напишите администратору',
   account_not_linked: 'Эта почта уже занята. Войдите тем способом, которым регистрировались',
   access_denied: 'Вход отменён',
   account_already_linked_to_different_user: 'Этот аккаунт уже подключён к другому человеку',
}

// failureText explains the code a provider or the server has put into the address. unknown is for a code without words.
export function failureText(code: unknown, unknown = 'Не получилось войти. Попробуйте ещё раз'): string {
   return typeof code === 'string' ? (failures[code] ?? unknown) : ''
}
