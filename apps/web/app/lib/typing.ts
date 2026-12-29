// typeKey tells what a key makes of the words typed over the grid; undefined is a key that means nothing there.
// A letter after a pause starts anew. Only a letter or a digit starts: a space scrolls the page, and Firefox opens its
// own search with «/».
export function typeKey(typed: string, key: string, goesOn: boolean): string | undefined {
   if (typed !== '' && key === 'Escape') {
      return ''
   }
   if (typed !== '' && key === 'Backspace') {
      return [...typed].slice(0, -1).join('')
   }
   if (typed !== '' && goesOn && [...key].length === 1) {
      return typed + key
   }
   return /^[\p{L}\p{N}]$/u.test(key) ? key : undefined
}
