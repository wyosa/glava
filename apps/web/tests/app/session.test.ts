import { beforeAll, expect, test } from 'bun:test'
import { useQueryCache } from '@pinia/colada'
import { register } from '../client'
import { network } from './browser'
import { mount } from './mount'
import { loadSession, useUntoldPages } from './page'

let first = { cookie: '', id: '' }
let second = { cookie: '', id: '' }
let reloads = 0

beforeAll(async () => {
   first = await register('the first at the device', 'user')
   second = await register('the second at the device', 'user')
   network.cookie = first.cookie
   Object.assign(window, { location: { reload: () => (reloads += 1) } })
})

const forget = async () => mount(useQueryCache).value.invalidateQueries({ key: ['session'] })

test('without an answer the last known session holds', async () => {
   mount(useQueryCache)
   network.status = 502
   expect(await loadSession().catch(() => 'nobody knows')).toBe('nobody knows' as never)
   network.status = 0
   expect((await loadSession())?.user.id).toBe(first.id)
   network.status = 502
   await forget()
   expect((await loadSession())?.user.id).toBe(first.id)
   network.status = 0
})

test('what one person has not told the server never goes to the account of another', async () => {
   const { value: pages } = mount(useUntoldPages)
   pages.keep({ bookId: 'diary', cfi: 'page', percent: 0.3, at: 1 })
   await Bun.sleep(10)
   // The session has ended by itself, and the same person is back: nothing is lost.
   network.cookie = ''
   await forget()
   expect(await loadSession()).toBeNull()
   network.cookie = first.cookie
   await forget()
   expect((await loadSession())?.user.id).toBe(first.id)
   expect(localStorage.getItem('reader-untold')).toContain('diary')

   network.cookie = second.cookie
   await forget()
   let goesOn = false
   void loadSession().then(() => {
      goesOn = true
   })
   await Bun.sleep(100)
   expect([localStorage.getItem('reader-untold'), localStorage.getItem('owner')]).toEqual([null, second.id])
   // The page starts anew, and until then nobody hears of the new session.
   expect([reloads, goesOn]).toEqual([1, false])
})
