import { expect, test } from 'bun:test'
import { existsSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { sweepPictures } from '../server/features/files/images'
import { addBook, register, send } from './client'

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

test('a picture nobody shows is swept away after a week, and one in use stays', async () => {
   const { cookie } = await register('Уборщик', 'editor')
   const imagePath = (name: string) => join(process.env.DATA_DIR ?? '', 'images', name)
   const at = (name: string) => `/api/images/${name}`
   const week = 7 * 24 * 60 * 60
   const make = (name: string, age: number) => {
      const time = Date.now() / 1000 - age
      writeFileSync(imagePath(name), name)
      utimesSync(imagePath(name), time, time)
   }
   const used = ['sweep-cover.jpg', 'sweep-cut.mp4', 'sweep-cut.jpg', 'sweep-whole.mp4', 'sweep-whole.jpg']
   for (const name of [...used, 'sweep-old.jpg', 'sweep-old.mp4']) {
      make(name, week + 60)
   }
   make('sweep-new.jpg', week - 60)
   await addBook(cookie, { cover: at('sweep-cover.jpg') })
   const image = { path: at('sweep-cut.mp4'), source: at('sweep-whole.mp4'), crop }
   await send('PUT', '/people/me', { cookie, body: { name: 'Имя', image } })

   await sweepPictures()
   const isThere = (name: string) => existsSync(imagePath(name))
   expect([...used, 'sweep-new.jpg'].filter((name) => !isThere(name))).toEqual([])
   expect(['sweep-old.jpg', 'sweep-old.mp4'].filter(isThere)).toEqual([])
})
