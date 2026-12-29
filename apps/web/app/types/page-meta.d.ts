import type { Role } from '#shared/roles'

declare module '#app' {
   interface PageMeta {
      // open: a page for people who have not signed in.
      open?: boolean
      // roles: who may see the page; the server checks the same on its own.
      roles?: Role[]
   }
}
