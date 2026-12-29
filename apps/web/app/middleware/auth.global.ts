import type { Role } from '#shared/roles'
import { loadSession } from '~/composables/useSession'

export default defineNuxtRouteMiddleware(async (to) => {
   if (to.meta.open === true) {
      return
   }
   const user = (await loadSession())?.user
   if (user === undefined) {
      return navigateTo({ name: 'login' })
   }
   if (to.meta.roles !== undefined && !to.meta.roles.includes(user.role as Role)) {
      return navigateTo({ name: 'index' })
   }
})
