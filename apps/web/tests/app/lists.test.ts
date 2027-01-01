import { beforeAll, expect, test } from 'bun:test'
import { addBook, register, send, written } from '../client'
import { network } from './browser'
import { mount } from './mount'
import { useBookList, useRefreshBooks } from './page'

const COUNT = 130
let editor = ''
let genre = ''

// The time the first part takes depends on what else the machine does.
async function arrived({ books }: ReturnType<typeof useBookList>): Promise<void> {
   while (books.value === undefined) {
      await Bun.sleep(5)
   }
}

const add = async (title: string) => addBook(editor, { title, authors: written('Автор Полки'), genres: ['Длинная полка'] })

beforeAll(async () => {
   ;({ cookie: editor } = await register('shelf editor', 'editor'))
   network.cookie = editor
   for (let n = 0; n < COUNT; n += 1) {
      await add(`Том ${n}`)
   }
   const genres = (await (await send('GET', '/genres', { cookie: editor })).json()) as { id: string; name: string }[]
   genre = genres.find(({ name }) => name === 'Длинная полка')?.id ?? ''
})

test('a list grows by parts, shows no book twice and comes back whole after a change', async () => {
   const { value, unmount } = mount(() => ({ list: useBookList({ genre }), refresh: useRefreshBooks() }))
   const { list, refresh } = value
   await arrived(list)
   expect([list.books.value?.length, list.total.value, list.rest.value.hasMore]).toEqual([60, COUNT, true])

   // The new one moves the others down, so the part that knows of it brings the whole list anew.
   const added = await add('Новинка')
   await list.loadMore()
   const ids = list.books.value?.map(({ id }) => id) ?? []
   expect([ids.length, new Set(ids).size, ids[0]]).toEqual([120, 120, added])

   await refresh()
   expect([list.books.value?.length, list.total.value, list.books.value?.[0]?.id]).toEqual([120, COUNT + 1, added])
   await list.loadMore()
   expect([list.books.value?.length, list.rest.value.hasMore]).toEqual([COUNT + 1, false])
   await send('DELETE', `/books/${added}`, { cookie: editor })
   await refresh()
   unmount()
})

test('a deleted book hides none of the others', async () => {
   await add('Лишняя')
   // With words of its own the list is not the one from the test before.
   const { value: list, unmount } = mount(() => useBookList({ genre, search: 'полки' }))
   await arrived(list)
   expect([list.books.value?.length, list.total.value]).toEqual([60, COUNT + 1])
   await send('DELETE', `/books/${list.books.value?.[0]?.id}`, { cookie: editor })
   await list.loadMore()
   await list.loadMore()
   expect([list.books.value?.length, list.total.value]).toEqual([COUNT, COUNT])
   unmount()
})

test('a part that did not come leaves the list as it is and comes with the next try', async () => {
   const { value: list, unmount } = mount(() => useBookList({ genre, search: 'автор' }))
   await arrived(list)
   network.isOn = false
   await list.loadMore()
   expect([list.books.value?.length, list.rest.value.hasMore, list.rest.value.error !== null]).toEqual([60, true, true])
   network.isOn = true
   await list.loadMore()
   expect([list.books.value?.length, list.rest.value.error]).toEqual([120, null])
   unmount()
})
