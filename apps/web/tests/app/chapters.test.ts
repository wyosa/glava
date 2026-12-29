import type { Book } from '../../app/lib/types'
import { beforeAll, expect, test } from 'bun:test'
import { shallowRef } from 'vue'
import { db } from '../../server/core/db'
import { files } from '../../server/core/schema'
import { addBook, register } from '../client'
import { network } from './browser'
import { mount } from './mount'
import { useChapterEditor } from './page'

const part = (id: string, name: string) => ({ id, type: 'audio' as const, name, path: name, size: 1, durationMs: 100_000 })
let bookId = ''

beforeAll(async () => {
   const { cookie } = await register('timeline editor', 'editor')
   network.cookie = cookie
   bookId = await addBook(cookie, { title: 'Три части' })
   db.insert(files)
      .values([part('part-1', '1.mp3'), part('part-2', '2.mp3'), part('part-3', '3.mp3')].map((file) => ({ ...file, bookId })))
      .run()
})

test('a chapter goes with its file when another one is deleted beside the editor', async () => {
   const withParts = (...ids: string[]) => ({ id: bookId, files: ids.map((id) => part(id, `${id}.mp3`)) }) as unknown as Book
   const book = shallowRef(withParts('part-1', 'part-2', 'part-3'))
   const { value: editor, unmount } = mount(() => useChapterEditor(book))
   while (editor.state.value === undefined) {
      await Bun.sleep(5)
   }
   for (const time of [10_000, 120_000, 230_000]) {
      editor.add(time)
   }
   const times = () => editor.chapters.value.map(({ time }) => time)

   // The same files in a new answer of the server move nothing.
   book.value = withParts('part-1', 'part-2', 'part-3')
   await Bun.sleep(5)
   expect(times()).toEqual([10_000, 120_000, 230_000])

   book.value = withParts('part-1', 'part-3')
   await Bun.sleep(5)
   expect(times()).toEqual([10_000, 130_000])
   expect(editor.isChanged.value).toBe(true)
   unmount()
})
