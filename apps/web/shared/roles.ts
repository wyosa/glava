import { createAccessControl } from 'better-auth/plugins/access'
import { adminAc, defaultStatements } from 'better-auth/plugins/admin/access'

// admin manages everything, editor adds books, user reads.
export const ROLES = ['admin', 'editor', 'user'] as const
export type Role = (typeof ROLES)[number]

export const accessControl = createAccessControl(defaultStatements)
export const accessRoles = {
   admin: accessControl.newRole(adminAc.statements),
   editor: accessControl.newRole({ user: [], session: [] }),
   user: accessControl.newRole({ user: [], session: [] }),
}
