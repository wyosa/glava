import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { db } from '../server/core/db'
import { accounts, progress, ratings, sessions } from '../server/core/schema'
import { changeSettings } from '../server/core/settings'
import { createInvite, inviteFirstAdmin } from '../server/features/users/service'
import { addBook, link, register, send, sessionOf, signIn } from './client'

describe('registration', () => {
   test('is closed without an invite', async () => {
      const { landed, cookie } = await signIn('stranger')
      expect(landed).toContain('/login?error=invite_required')
      expect(await sessionOf(cookie)).toBeNull()
      expect(await (await send('GET', '/registration')).json()).toEqual({ inviteOnly: true, needsApproval: false })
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
      changeSettings({ inviteOnly: false })
   })
   afterAll(() => {
      changeSettings({ inviteOnly: true })
   })

   test('lets a stranger in as a reader', async () => {
      expect(await (await send('GET', '/registration')).json()).toEqual({ inviteOnly: false, needsApproval: false })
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

describe('approval', () => {
   const PENDING = '/login?error=approval_pending'
   const listed = async (cookie: string, name: string) => {
      const { users } = (await (await send('GET', '/auth/admin/list-users?limit=500', { cookie })).json()) as {
         users: { id: string; name: string; approved: boolean; role: string }[]
      }
      return users.find((user) => user.name === name)
   }
   const approve = async (cookie: string, id = '') => send('PUT', `/people/${id}/approval`, { cookie })

   beforeAll(() => {
      changeSettings({ inviteOnly: false, needsApproval: true })
   })
   afterAll(() => {
      changeSettings({ inviteOnly: true, needsApproval: false })
   })

   test('a new person stays outside until an admin lets them in', async () => {
      const admin = await register('gatekeeper', 'admin')
      for (const visit of [await signIn('newcomer'), await signIn('newcomer')]) {
         expect(visit.landed).toContain(PENDING)
         expect(await sessionOf(visit.cookie)).toBeNull()
         expect((await send('GET', '/books', { cookie: visit.cookie })).status).toBe(401)
      }
      const person = await listed(admin.cookie, 'newcomer')
      expect(person).toMatchObject({ approved: false, role: 'user' })
      expect((await send('GET', `/people/${person?.id}`)).status).toBe(404)

      expect((await approve(admin.cookie, person?.id)).status).toBe(200)
      const { landed, cookie } = await signIn('newcomer')
      expect(landed).toBe('/')
      expect((await send('GET', '/books', { cookie })).status).toBe(200)
      expect((await send('GET', `/people/${person?.id}`)).status).toBe(200)
      expect((await approve(admin.cookie, 'nobody')).status).toBe(404)
   })

   test('an invite of an admin brings its role and waits too', async () => {
      const admin = await register('host', 'admin')
      const invite = await send('POST', '/invites', { cookie: admin.cookie, body: { role: 'editor' } })
      const { code } = (await invite.json()) as { code: string }
      expect((await signIn('guest', code)).landed).toContain(PENDING)
      await approve(admin.cookie, (await listed(admin.cookie, 'guest'))?.id)
      expect((await sessionOf((await signIn('guest')).cookie))?.user.role).toBe('editor')
   })

   test('the first admin comes in by the link of the server', async () => {
      const { landed, cookie } = await signIn('founder', createInvite('admin', null))
      expect(landed).toBe('/')
      expect((await sessionOf(cookie))?.user.role).toBe('admin')
   })

   test('those who came before the setting stay in, and those who wait go on waiting after it', async () => {
      changeSettings({ needsApproval: false })
      expect((await signIn('early')).landed).toBe('/')
      changeSettings({ needsApproval: true })
      expect((await signIn('early')).landed).toBe('/')
      expect((await signIn('patient')).landed).toContain(PENDING)
      changeSettings({ needsApproval: false })
      expect((await signIn('patient')).landed).toContain(PENDING)
      changeSettings({ needsApproval: true })
   })

   test('a refused person does not come in, even approved', async () => {
      const admin = await register('strict', 'admin')
      await signIn('unwanted')
      const id = (await listed(admin.cookie, 'unwanted'))?.id
      await send('POST', '/auth/admin/ban-user', { cookie: admin.cookie, body: { userId: id } })
      await approve(admin.cookie, id)
      const { landed, cookie } = await signIn('unwanted')
      expect(landed).toContain('/login?error=')
      expect(await sessionOf(cookie)).toBeNull()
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

   test('only an admin decides who may register, one setting at a time', async () => {
      const admin = await register('keeper', 'admin')
      const people = [await register('helper', 'editor'), await register('visitor', 'user'), { cookie: '', id: '' }]
      for (const { cookie } of people) {
         const status = cookie === '' ? 401 : 403
         expect((await send('PATCH', '/registration', { cookie, body: { inviteOnly: false } })).status).toBe(status)
         expect((await send('PUT', `/people/${admin.id}/approval`, { cookie })).status).toBe(status)
      }
      const change = async (body: unknown) => {
         const { status } = await send('PATCH', '/registration', { cookie: admin.cookie, body })
         return [status, await (await send('GET', '/registration')).json()]
      }
      expect(await change({ needsApproval: true })).toEqual([200, { inviteOnly: true, needsApproval: true }])
      expect(await change({ inviteOnly: false })).toEqual([200, { inviteOnly: false, needsApproval: true }])
      expect(await change({ inviteOnly: 'no' })).toEqual([400, { inviteOnly: false, needsApproval: true }])
      expect(await change({ inviteOnly: true, needsApproval: false })).toEqual([200, { inviteOnly: true, needsApproval: false }])
   })

   test('a ban ends the sessions and closes the door', async () => {
      const admin = await register('boss', 'admin')
      const user = await register('banned', 'user')

      await send('POST', '/auth/admin/ban-user', { cookie: admin.cookie, body: { userId: user.id } })

      expect(await sessionOf(user.cookie)).toBeNull()
      // The app finds the words by this code.
      expect((await signIn('banned')).landed).toContain('/login?error=BANNED_USER')
   })
})

describe('a deleted person', () => {
   const remove = async (cookie: string, id: string) => (await send('DELETE', `/people/${id}`, { cookie })).status

   test('is deleted by an admin only, and never by themselves', async () => {
      const admin = await register('remover', 'admin')
      const editor = await register('no remover', 'editor')
      const user = await register('bystander', 'user')
      expect(await remove('', user.id)).toBe(401)
      expect(await remove(user.cookie, user.id)).toBe(403)
      expect(await remove(editor.cookie, user.id)).toBe(403)
      expect(await remove(admin.cookie, admin.id)).toBe(403)
      // The way of Better Auth would leave the invites behind.
      const around = await send('POST', '/auth/admin/remove-user', { cookie: admin.cookie, body: { userId: user.id } })
      expect(around.ok).toBe(false)
      for (const { cookie } of [admin, editor, user]) {
         expect(await sessionOf(cookie)).not.toBeNull()
      }
   })

   test('leaves nothing behind but the books, and comes back as somebody new', async () => {
      const admin = await register('cleaner', 'admin')
      const person = await register('leaver', 'editor')
      const book = await addBook(person.cookie, {})
      await send('PUT', '/people/me', { cookie: person.cookie, body: { name: 'leaver', handle: 'leaver' } })
      await send('PUT', `/my/books/${book}/status`, { cookie: person.cookie, body: { status: 'done' } })
      await send('PUT', `/my/books/${book}/rating`, { cookie: person.cookie, body: { value: 5 } })
      const rowsOf = (id: string) =>
         [accounts, sessions, progress, ratings].map((table) => db.$count(table, eq(table.userId, id)))
      expect(await Promise.all(rowsOf(person.id))).toEqual([1, 1, 1, 1])

      expect(await remove(admin.cookie, person.id)).toBe(200)
      expect(await Promise.all(rowsOf(person.id))).toEqual([0, 0, 0, 0])
      expect(await sessionOf(person.cookie)).toBeNull()
      expect((await send('GET', '/people/leaver')).status).toBe(404)
      expect((await send('GET', `/books/${book}`, { cookie: admin.cookie })).status).toBe(200)
      expect(await remove(admin.cookie, person.id)).toBe(404)

      expect((await signIn('leaver')).landed).toContain('/login?error=invite_required')
      const again = await register('leaver', 'user')
      expect(again.id).not.toBe(person.id)
   })

   test('takes their open invites along', async () => {
      const admin = await register('stays', 'admin')
      const leaving = await register('leaves', 'admin')
      const invite = async (cookie: string) =>
         ((await (await send('POST', '/invites', { cookie, body: { role: 'admin' } })).json()) as { code: string }).code
      const [kept, spent, open] = [await invite(admin.cookie), await invite(leaving.cookie), await invite(leaving.cookie)]
      const guest = await signIn('guest of the leaving', spent)

      expect(await remove(admin.cookie, leaving.id)).toBe(200)
      expect(await (await send('GET', `/invites/${open}`)).json()).toEqual({ open: false })
      expect((await signIn('leaves', open)).landed).toContain('/login?error=invite_required')
      expect(await (await send('GET', `/invites/${kept}`)).json()).toEqual({ open: true })
      expect(await sessionOf(guest.cookie)).not.toBeNull()
   })
})
