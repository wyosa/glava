import type { Reason } from '../shared/refusals'
import { describe, expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import { isInSection, sectionsFor } from '../app/lib/navigation'
import { handleProblem, toHandle } from '../shared/handles'
import { register, send, sessionOf } from './client'

const save = async (cookie: string, handle?: string | null) =>
   send('PUT', '/people/me', { cookie, body: { name: 'Имя', handle } })
const person = async (address: string) => {
   const response = await send('GET', `/people/${encodeURIComponent(address)}`)
   return response.ok ? ((await response.json()) as { id: string; handle: string | null }) : response.status
}

describe('the rules of a handle', () => {
   test('letters, digits and single hyphens pass', () => {
      for (const handle of ['anna', 'bob', 'ivan-petrov', 'r2d2', 'a-1-b', 'mylene', 'administrators-son', 'a'.repeat(30)]) {
         expect([handle, handleProblem(handle)]).toEqual([handle, undefined])
      }
      expect(toHandle('  Anna ')).toBe('anna')
   })

   test('nothing else does', () => {
      const wrong = ['', 'ab', 'a'.repeat(31), '1anna', '-anna', 'anna-', 'an--na', 'an_na', 'an.na', 'an na', 'an/na', '../api']
      const tricky = ['анна', 'аnna', 'anna\n', 'anna\0', 'an%2Fna', 'anna?x', 'anna#x', '<b>x</b>', 'sw.js', '_nuxt', 'ännä']
      for (const handle of [...wrong, ...tricky]) {
         expect([handle, handleProblem(handle)]).not.toEqual([handle, undefined])
      }
   })

   test('no page of the app and no file of the site can be a handle', () => {
      const names = ['app/pages', 'public'].flatMap((folder) => readdirSync(folder)).map((name) => name.replace(/\.vue$/, ''))
      expect(names).toContain('settings')
      for (const name of [...names, 'api']) {
         expect([name, handleProblem(name)]).not.toEqual([name, undefined])
      }
   })
})

describe('the link of a person', () => {
   test('opens the public page to everybody, in any case, beside the old address', async () => {
      const { cookie, id } = await register('Анна', 'user')
      expect(await person(id)).toMatchObject({ id, handle: null })

      expect((await save(cookie, ' Anna-K ')).status).toBe(200)
      for (const address of ['anna-k', 'ANNA-K', id]) {
         expect(await person(address)).toMatchObject({ id, handle: 'anna-k' })
      }
      expect((await sessionOf(cookie))?.user).toMatchObject({ handle: 'anna-k' })
   })

   test('stays when only the name changes, moves when it changes, and comes off', async () => {
      const { cookie, id } = await register('Борис', 'user')
      await save(cookie, 'boris')
      await save(cookie)
      expect(await person('boris')).toMatchObject({ id })
      await save(cookie, 'boris-2')
      expect(await person('boris')).toBe(404)
      expect(await person('boris-2')).toMatchObject({ id })
      await save(cookie, null)
      expect(await person('boris-2')).toBe(404)
      expect(await person(id)).toMatchObject({ id, handle: null })
   })

   test('belongs to one person', async () => {
      const [first, second] = [await register('Вера', 'user'), await register('Другая Вера', 'user')]
      expect((await save(first.cookie, 'vera')).status).toBe(200)
      expect((await save(first.cookie, 'vera')).status).toBe(200)
      expect((await save(second.cookie, 'VERA')).status).toBe(409)
      const race = await Promise.all([save(first.cookie, 'vera-new'), save(second.cookie, 'vera-new')])
      expect(race.map(({ status }) => status).sort()).toEqual([200, 409])
   })

   test('a refused handle changes nothing and says why', async () => {
      const { cookie, id } = await register('Глеб', 'user')
      for (const handle of ['admin', 'API', 'settings', 'глеб', '../my', 'a', '', 'x'.repeat(100)]) {
         const refused = await save(cookie, handle)
         expect([handle, refused.status]).toEqual([handle, 400])
         expect(((await refused.json()) as Reason).code).toStartWith('handle')
      }
      expect(await person(id)).toMatchObject({ name: 'Глеб', handle: null })
   })

   test('needs a sign-in and has no way around the rules', async () => {
      const boss = await register('Начальник', 'admin')
      expect((await save('', 'nobody')).status).toBe(401)
      const data = { handle: 'admin' }
      const byAdmin = await send('POST', '/auth/admin/update-user', { cookie: boss.cookie, body: { userId: boss.id, data } })
      expect(byAdmin.ok).toBe(false)
      expect((await send('POST', '/auth/update-user', { cookie: boss.cookie, body: data })).ok).toBe(false)
      expect(await person(boss.id)).toMatchObject({ handle: null })
   })

   test('of a banned person opens nothing and goes to nobody', async () => {
      const [boss, banned, other] = [
         await register('Главный', 'admin'),
         await register('Изгнан', 'user'),
         await register('Ловкач', 'user'),
      ]
      await save(banned.cookie, 'gone')
      await send('POST', '/auth/admin/ban-user', { cookie: boss.cookie, body: { userId: banned.id } })
      expect(await person('gone')).toBe(404)
      expect((await save(other.cookie, 'gone')).status).toBe(409)
   })
})

describe('the menu', () => {
   const active = (path: string, role = 'admin') =>
      sectionsFor({ id: 'Id_1', role, handle: 'mylene' })
         .filter((section) => isInSection(section, path))
         .map(({ label }) => label)

   test('marks the section of the address and not of a similar one', () => {
      expect(active('/')).toEqual(['nav.home'])
      expect(active('/my')).toEqual(['nav.library'])
      expect(active('/admin/books/1')).toEqual(['nav.admin'])
      for (const path of ['/mylene', '/people/Id_1', '/settings']) {
         expect(active(path)).toEqual(['nav.profile'])
      }
      for (const path of ['/myron', '/administrators-son', '/people/other']) {
         expect(active(path)).toEqual([])
      }
   })

   test('shows the admin part only to those who work there, and the settings to the others', () => {
      const last = (role: string) =>
         sectionsFor({ id: '1', role })
            .map(({ label }) => label)
            .slice(2)
      expect(last('user')).toEqual(['nav.profile', 'words.settings'])
      expect(last('editor')).toEqual(['nav.profile', 'nav.admin'])
      expect(last('admin')).toEqual(['nav.profile', 'nav.admin'])
      expect(active('/settings', 'user')).toEqual(['words.settings'])
      expect(active('/mylene', 'user')).toEqual(['nav.profile'])
   })
})
