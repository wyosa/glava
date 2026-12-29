import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { env } from '../server/core/env'
import { createInvite, inviteFirstAdmin } from '../server/features/users/service'
import { link, register, send, sessionOf, signIn } from './client'

describe('registration', () => {
   test('is closed without an invite', async () => {
      const { landed, cookie } = await signIn('stranger')
      expect(landed).toContain('/login?error=invite_required')
      expect(await sessionOf(cookie)).toBeNull()
      expect(await (await send('GET', '/registration')).json()).toEqual({ inviteOnly: true })
   })

   test('an invite works once', async () => {
      const code = createInvite('user', null)
      const landed = await Promise.all([signIn('one', code), signIn('two', code)])
      expect(landed.filter((visit) => visit.landed === '/').length).toBe(1)
      expect(await (await send('GET', `/invites/${code}`)).json()).toEqual({ open: false })
   })

   test('a known person signs in without spending an invite', async () => {
      const { id } = await register('returning', 'user')
      const code = createInvite('admin', null)
      const session = await sessionOf((await signIn('returning', code)).cookie)
      expect(session?.user).toMatchObject({ id, role: 'user' })
      expect(await (await send('GET', `/invites/${code}`)).json()).toEqual({ open: true })
   })

   test('a new start closes the admin links of earlier starts', async () => {
      const code = createInvite('admin', null)
      inviteFirstAdmin()
      expect(await (await send('GET', `/invites/${code}`)).json()).toEqual({ open: false })
   })

   test('there is no password', async () => {
      const body = { name: 'x', email: 'x@test.io', password: 'correct horse' }
      expect((await send('POST', '/auth/sign-up/email', { body })).status).toBe(400)
      expect((await send('POST', '/auth/sign-in/email', { body })).status).toBe(400)
   })
})

describe('open registration', () => {
   beforeAll(() => {
      env.inviteOnly = false
   })
   afterAll(() => {
      env.inviteOnly = true
   })

   test('lets a stranger in as a reader', async () => {
      expect(await (await send('GET', '/registration')).json()).toEqual({ inviteOnly: false })
      const { landed, cookie } = await signIn('passer-by')
      expect(landed).toBe('/')
      expect((await sessionOf(cookie))?.user.role).toBe('user')
   })

   test('an invite still brings its role, and only once', async () => {
      const code = createInvite('editor', null)
      expect((await sessionOf((await signIn('invited', code)).cookie))?.user.role).toBe('editor')
      expect((await sessionOf((await signIn('late', code)).cookie))?.user.role).toBe('user')
   })
})

test('a second way in leads to the same account, and the last one stays', async () => {
   const { cookie, id } = await register('Первый вход', 'user')
   expect(await link('Второй вход', cookie)).toBe('/settings')
   expect((await sessionOf((await signIn('Второй вход')).cookie))?.user.id).toBe(id)

   const other = await register('Чужой', 'user')
   expect(await link('Второй вход', other.cookie)).toContain('error=')

   const list = async () => (await (await send('GET', '/auth/list-accounts', { cookie })).json()) as { id: string }[]
   const [first, second] = await list()
   expect((await send('POST', '/auth/unlink-account', { cookie, body: { accountId: first?.id } })).status).toBe(200)
   expect((await send('POST', '/auth/unlink-account', { cookie, body: { accountId: second?.id } })).status).toBe(400)
   expect((await list()).length).toBe(1)
})

describe('roles', () => {
   test('only an admin manages invites and people', async () => {
      const admin = await register('admin', 'admin')
      const editor = await register('editor', 'editor')
      const user = await register('user', 'user')

      for (const [cookie, status] of [
         [admin.cookie, 200],
         [editor.cookie, 403],
         [user.cookie, 403],
         ['', 401],
      ] as const) {
         expect((await send('GET', '/invites', { cookie })).status).toBe(status)
         expect((await send('POST', '/invites', { cookie, body: { role: 'admin' } })).status).toBe(status)
         expect((await send('GET', '/auth/admin/list-users', { cookie })).status).toBe(status)
      }

      const promote = { userId: user.id, role: 'admin' }
      expect((await send('POST', '/auth/admin/set-role', { cookie: user.cookie, body: promote })).status).toBe(403)
      expect((await send('POST', '/auth/admin/set-role', { cookie: editor.cookie, body: promote })).status).toBe(403)
   })

   test('a ban ends the sessions and closes the door', async () => {
      const admin = await register('boss', 'admin')
      const user = await register('banned', 'user')

      await send('POST', '/auth/admin/ban-user', { cookie: admin.cookie, body: { userId: user.id } })

      expect(await sessionOf(user.cookie)).toBeNull()
      expect((await signIn('banned')).landed).toContain('/login?error=')
   })
})
