import { expect, test } from 'bun:test'
import { register, send } from './client'

const crop = { x: 0.5, y: 0.4, zoom: 2, turns: 1, tilt: -3.5, isMirrored: false }
const banner = { path: '/api/images/cut.jpg', source: '/api/images/whole.jpg', crop }

test('only the owner learns what a picture was cut from', async () => {
   const { cookie, id } = await register('С баннером', 'user')
   const other = await register('Любопытный', 'admin')
   expect((await send('PUT', '/people/me', { cookie, body: { name: 'Имя', banner } })).status).toBe(200)

   const own = await send('GET', '/people/me/pictures', { cookie })
   expect(await own.json()).toEqual({ image: null, banner: { source: banner.source, crop } })
   expect((await send('GET', '/people/me/pictures')).status).toBe(401)
   expect(await (await send('GET', '/people/me/pictures', { cookie: other.cookie })).json()).toEqual({
      image: null,
      banner: null,
   })

   const answers = [`/people/${id}`, '/auth/admin/list-users'].map(async (path) =>
      (await send('GET', path, { cookie: other.cookie })).text(),
   )
   for (const answer of await Promise.all(answers)) {
      expect(answer).toContain(id)
      expect(answer).not.toContain('whole.jpg')
   }
   expect(await answers[0]).toContain(banner.path)
})

test('a picture stays until it is changed, and goes away with what it was cut from', async () => {
   const { cookie } = await register('Сменщик', 'user')
   const pictures = async () => (await send('GET', '/people/me/pictures', { cookie })).json()
   await send('PUT', '/people/me', { cookie, body: { name: 'Имя', banner, image: banner } })
   await send('PUT', '/people/me', { cookie, body: { name: 'Другое имя' } })
   expect(await pictures()).toMatchObject({ image: { crop }, banner: { crop } })
   await send('PUT', '/people/me', { cookie, body: { name: 'Имя', banner: null } })
   expect(await pictures()).toMatchObject({ image: { crop }, banner: null })
})

test('pictures of other sites and impossible frames are refused', async () => {
   const { cookie } = await register('Выдумщик', 'user')
   for (const wrong of [
      { ...banner, path: 'https://example.com/a.jpg' },
      { ...banner, source: 'https://example.com/a.jpg' },
      { ...banner, crop: { ...crop, zoom: 0 } },
      { ...banner, crop: { ...crop, turns: 1.5 } },
   ]) {
      expect((await send('PUT', '/people/me', { cookie, body: { name: 'Имя', banner: wrong } })).status).toBe(400)
   }
})
