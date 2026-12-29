import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { Role } from '#shared/roles'
import type { MessageKey } from '~/lib/i18n'
import {
   IconBook,
   IconBookFilled,
   IconHome,
   IconHomeFilled,
   IconShield,
   IconShieldFilled,
   IconUser,
   IconUserFilled,
} from '@tabler/icons-vue'
import { pageOf } from './people'

export interface Section {
   to: RouteLocationRaw
   // The addresses that belong to the section, each with everything under it.
   paths: string[]
   label: MessageKey
   icon: Component
   activeIcon: Component
   // Opens a menu with this page, the settings and the way out.
   menu?: true
}

interface Viewer {
   id: string
   role?: string | null
   handle?: string | null
}

const home: Section = { to: { name: 'index' }, paths: ['/'], label: 'nav.home', icon: IconHome, activeIcon: IconHomeFilled }
const library: Section = {
   to: { name: 'my' },
   paths: ['/my'],
   label: 'nav.library',
   icon: IconBook,
   activeIcon: IconBookFilled,
}
const admin: Section = {
   to: { name: 'admin-books' },
   paths: ['/admin'],
   label: 'nav.admin',
   icon: IconShield,
   activeIcon: IconShieldFilled,
}
const adminRoles: Role[] = ['admin', 'editor']

// The profile is the person's own public page, with the settings behind it.
const profileOf = (user: Viewer): Section => ({
   to: pageOf(user),
   paths: ['/settings', `/people/${user.id}`, ...(typeof user.handle === 'string' ? [`/${user.handle}`] : [])],
   label: 'nav.profile',
   icon: IconUser,
   activeIcon: IconUserFilled,
   menu: true,
})

export function sectionsFor(user: Viewer | undefined): Section[] {
   if (user === undefined) {
      return []
   }
   const sections = [home, library, profileOf(user)]
   return adminRoles.includes(user.role as Role) ? [...sections, admin] : sections
}

// By whole parts of the address: the page of a person named /mylene is not in /my.
export function isInSection(section: Section, path: string): boolean {
   return section.paths.some((own) => path === own || path.startsWith(`${own}/`))
}
