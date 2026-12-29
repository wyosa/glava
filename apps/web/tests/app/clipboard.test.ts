import { afterAll, expect, test } from 'bun:test'
import { copiedPicture, pastedPicture } from '../../app/lib/clipboard'

const picture = new File(['png'], 'image.png', { type: 'image/png' })
const book = new File(['epub'], 'book.epub', { type: 'application/epub+zip' })
const pasted = (types: string[], ...files: File[]) => ({ types, files: files as unknown as FileList })

test('a pasted picture is taken anywhere on the page, a field too', () => {
   expect(pastedPicture(pasted(['Files'], picture), false)).toBe(picture)
   expect(pastedPicture(pasted(['text/html', 'Files'], picture), true)).toBe(picture)
   // A file copied in Finder brings its name along.
   expect(pastedPicture(pasted(['text/plain', 'Files'], book, picture), false)).toBe(picture)
})

test('text and files of other kinds are not a picture', () => {
   expect(pastedPicture(pasted(['text/plain']), false)).toBeUndefined()
   expect(pastedPicture(pasted(['Files'], book), false)).toBeUndefined()
   expect(pastedPicture(pasted(['text/plain', 'Files'], picture), true)).toBeUndefined()
})

// What the button finds in the clipboard of the browser.
let read = async (): Promise<unknown[]> => Promise.resolve([])
Object.defineProperty(navigator, 'clipboard', { value: { read: async () => read() }, configurable: true })
afterAll(() => {
   Reflect.deleteProperty(navigator, 'clipboard')
})
const holds = (...types: string[]) => ({ types, getType: async (type: string) => Promise.resolve(new Blob([], { type })) })

test('the button finds the picture among everything that is copied', async () => {
   read = async () => Promise.resolve([holds('text/plain'), holds('text/html', 'image/png')])
   expect((await copiedPicture()).type).toBe('image/png')
})

test('the button tells an empty clipboard from a closed one', () => {
   read = async () => Promise.resolve([holds('text/plain')])
   expect(copiedPicture()).rejects.toThrow('There is no picture')
   read = async () => Promise.reject(new DOMException('', 'NotAllowedError'))
   expect(copiedPicture()).rejects.toThrow('did not let us read')
})
