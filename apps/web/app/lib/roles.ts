import { t } from '~/lib/i18n'

export const roleOptions = () => (['user', 'editor', 'admin'] as const).map((value) => ({ value, label: t(`roles.${value}`) }))
