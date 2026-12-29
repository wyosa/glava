import { t } from '~/lib/i18n'
import { PictureError } from '~/lib/image'

const isPicture = (type: string): boolean => type.startsWith('image/')

// pastedPicture is what Ctrl+V brings. Text pasted into a field stays text, even when a picture of it comes along, as from
// Word.
export function pastedPicture({ files, types }: Pick<DataTransfer, 'files' | 'types'>, isInField: boolean): File | undefined {
   return isInField && types.includes('text/plain') ? undefined : [...files].find(({ type }) => isPicture(type))
}

// An old browser does not let a page read the clipboard, and no browser does without HTTPS.
export const canReadClipboard = (): boolean => 'clipboard' in navigator && 'read' in navigator.clipboard

// copiedPicture reads the clipboard for a button. Safari allows it only right in the click, so nothing may be awaited before.
export async function copiedPicture(): Promise<Blob> {
   const items = await navigator.clipboard.read().catch(() => {
      throw new PictureError(t('picture.clipboardClosed'))
   })
   for (const item of items) {
      const type = item.types.find(isPicture)
      if (type !== undefined) {
         return item.getType(type)
      }
   }
   throw new PictureError(t('picture.clipboardEmpty'))
}
