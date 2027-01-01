import type { PictureEdit } from '../../../shared/pictures'
import type { Role } from '../../../shared/roles'
import { handleProblem, toHandle } from '../../../shared/handles'
import { env } from '../../core/env'
import { found, refusal } from '../../core/errors'
import { newId } from '../../core/id'
import { deletePerson, deleteServerInvites, findHandleOwner, hasActiveAdmin, insertInvite, updatePerson } from './store'

const INVITE_LIFETIME = 7 * 24 * 60 * 60 * 1000

export function createInvite(role: Role, createdBy: string | null): string {
   const code = newId()
   insertInvite({ code, role, createdBy, expiresAt: new Date(Date.now() + INVITE_LIFETIME) })
   return code
}

// A server without a working admin prints an admin invite: the first start, or the way back in.
// Links from earlier starts stay in old logs, so they stop working.
export function inviteFirstAdmin(): void {
   deleteServerInvites()
   if (!hasActiveAdmin()) {
      console.warn(`\nThere is no admin yet. Sign up as one: ${env.appUrl}/invite/${createInvite('admin', null)}\n`)
   }
}

interface PictureChange extends PictureEdit {
   path: string
}

interface PersonChange {
   name: string
   image?: PictureChange | null
   banner?: PictureChange | null
   handle?: string | null
}

export function changePerson(id: string, { name, image, banner, handle }: PersonChange): void {
   updatePerson(id, {
      name,
      image: image && image.path,
      imageEdit: image && { source: image.source, crop: image.crop },
      banner: banner && banner.path,
      bannerEdit: banner && { source: banner.source, crop: banner.crop },
      handle: typeof handle === 'string' ? freeHandle(handle, id) : handle,
   })
}

// Nobody removes themselves: the library would lose its admin.
export function removePerson(id: string, adminId: string): void {
   if (id === adminId) {
      throw refusal(403, 'notAllowed')
   }
   found(deletePerson(id))
}

// Nothing waits between this check and the write, so two people cannot get one handle; the index of the table holds it too.
function freeHandle(text: string, personId: string): string {
   const handle = toHandle(text)
   const problem = handleProblem(handle)
   if (problem !== undefined) {
      throw refusal(400, problem.code, problem.values)
   }
   const owner = findHandleOwner(handle)
   if (owner !== undefined && owner !== personId) {
      throw refusal(409, 'handleTaken')
   }
   return handle
}
