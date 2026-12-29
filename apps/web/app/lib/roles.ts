import type { Role } from '#shared/roles'

export const roleNames: Record<Role, string> = {
   admin: 'Админ',
   editor: 'Редактор',
   user: 'Читатель',
}

export const roleOptions = (['user', 'editor', 'admin'] as const).map((value) => ({ value, label: roleNames[value] }))
