// dev is a local stand-in without keys: the server offers it in development only.
export type Provider = 'google' | 'telegram' | 'github' | 'dev'

// Telegram gives no email, and an account needs one: such an address reaches nobody and is never shown.
const NO_EMAIL = '@no-email.invalid'

export const stubEmail = (provider: Provider, id: string): string => `${provider}-${id}${NO_EMAIL}`
export const isRealEmail = (email: string): boolean => !email.endsWith(NO_EMAIL)
