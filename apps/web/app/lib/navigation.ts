import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { Role } from '#shared/roles'
import type { MessageKey } from '~/lib/i18n'
import {
   IconBook,
   IconBookFilled,
   IconHome,
   IconHomeFilled,
   IconSettings,
   IconSettingsFilled,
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
const settings: Section = {
   to: { name: 'settings' },
   paths: ['/settings'],
   label: 'words.settings',
   icon: IconSettings,
   activeIcon: IconSettingsFilled,
}
const adminRoles: Role[] = ['admin', 'editor']

// The profile is the person's own public page.
const profileOf = (user: Viewer): Section => ({
   to: pageOf(user),
   paths: [`/people/${user.id}`, ...(typeof user.handle === 'string' ? [`/${user.handle}`] : [])],
   label: 'nav.profile',
   icon: IconUser,
   activeIcon: IconUserFilled,
})

export function sectionsFor(user: Viewer | undefined): Section[] {
   if (user === undefined) {
      return []
   }
   const profile = profileOf(user)
   if (!adminRoles.includes(user.role as Role)) {
      return [home, library, profile, settings]
   }
   // A phone has room for four sections, so here the settings are behind the gear on the person's own page.
   return [home, library, { ...profile, paths: [...profile.paths, ...settings.paths] }, admin]
}

// By whole parts of the address: the page of a person named /mylene is not in /my.
export function isInSection(section: Section, path: string): boolean {
   return section.paths.some((own) => path === own || path.startsWith(`${own}/`))
}
