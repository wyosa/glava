import type { Font, ReaderLook } from '~/lib/readerLook'
import garamondItalic from '@fontsource-variable/eb-garamond/wght-italic.css?inline'
import garamond from '@fontsource-variable/eb-garamond/wght.css?inline'
import literataItalic from '@fontsource-variable/literata/wght-italic.css?inline'
import literata from '@fontsource-variable/literata/wght.css?inline'
import loraItalic from '@fontsource-variable/lora/wght-italic.css?inline'
import lora from '@fontsource-variable/lora/wght.css?inline'
import merriweatherItalic from '@fontsource-variable/merriweather/wght-italic.css?inline'
import merriweather from '@fontsource-variable/merriweather/wght.css?inline'
import sourceItalic from '@fontsource-variable/source-serif-4/wght-italic.css?inline'
import source from '@fontsource-variable/source-serif-4/wght.css?inline'
import wix from '@fontsource-variable/wix-madefor-text/wght.css?inline'
import { themeColors } from '~/lib/readerLook'

interface Face {
   name: string
   family: string
   css: string
   // The letters of some fonts are drawn smaller than those of others: this makes 100% look the same in all of them.
   scale: number
}

export const fonts: Record<Font, Face> = {
   literata: { name: 'Literata', family: `'Literata Variable', Georgia, serif`, css: literata + literataItalic, scale: 1 },
   source: { name: 'Source Serif', family: `'Source Serif 4 Variable', Georgia, serif`, css: source + sourceItalic, scale: 1.06 },
   lora: { name: 'Lora', family: `'Lora Variable', Georgia, serif`, css: lora + loraItalic, scale: 1 },
   merriweather: {
      name: 'Merriweather',
      family: `'Merriweather Variable', Georgia, serif`,
      css: merriweather + merriweatherItalic,
      scale: 0.93,
   },
   garamond: {
      name: 'EB Garamond',
      family: `'EB Garamond Variable', Georgia, serif`,
      css: garamond + garamondItalic,
      scale: 1.18,
   },
   // Its italic has no Cyrillic, and the browser slants the upright letters better than it mixes two fonts.
   wix: { name: 'Wix Madefor', family: `'Wix Madefor Text Variable', system-ui, sans-serif`, css: wix, scale: 0.98 },
}

// withAddresses completes the addresses of the files: a frame made of a blob has none to count them from.
const withAddresses = (css: string) =>
   css.replaceAll(/url\((["']?)(?!data:)([^"')]+)\1\)/g, (_, _quote, url: string) => {
      return `url("${new URL(url, window.location.href).href}")`
   })

export const allFaces = () =>
   Object.values(fonts)
      .map(({ css }) => withAddresses(css))
      .join('\n')

// followAlign lets the person choose between even and ragged lines: what a book says about it becomes a variable. Lines in
// the centre and at the right stay as they are.
export function followAlign(book: { transformTarget?: EventTarget }): void {
   book.transformTarget?.addEventListener('data', (event) => {
      const { detail } = event as CustomEvent<{ data: unknown }>
      detail.data = Promise.resolve(detail.data).then((data) =>
         typeof data === 'string'
            ? data.replaceAll(/text-align\s*:\s*(justify|left|start)\b/g, 'text-align: var(--text-align, $1)')
            : data,
      )
   })
}

// epubStyle returns what goes before the styles of the book and what goes after them.
export function epubStyle(look: ReaderLook): [before: string, after: string] {
   const { page, ink, link, mark } = themeColors[look.theme]
   const font = fonts[look.font]
   const hyphens = look.isHyphenated ? 'auto' : 'none'
   const before = `
      ${withAddresses(font.css)}
      html {
         --text-align: ${look.isJustified ? 'justify' : 'start'};
      }
      body {
         text-align: var(--text-align);
      }
      h1, h2, h3, h4, h5, h6 {
         --text-align: start;
      }
      /* What is wider than the page would lie over the words of the next ones, and its end could not be reached. */
      :where(body *) {
         max-width: 100%;
      }
      td, th {
         overflow-wrap: anywhere;
      }
   `
   const after = `
      /* An iPhone enlarges the text of what is wider than it stands, every paragraph in its own way, and then neither the
         size nor the margins the person has chosen are seen. The page forbids it, but its frames do not know that. */
      html, body {
         -webkit-text-size-adjust: 100% !important;
         text-size-adjust: 100% !important;
      }
      html {
         color-scheme: ${look.theme === 'dark' || look.theme === 'gray' ? 'dark' : 'light'};
         background: ${page};
         color: ${ink};
         font-size: ${look.size * font.scale}% !important;
      }
      body {
         background: none !important;
         color: inherit !important;
         font-family: ${font.family} !important;
      }
      body * {
         background-color: transparent !important;
         color: inherit !important;
      }
      p, li, blockquote, dd, div, span, em, strong, i, b {
         font-family: inherit !important;
      }
      a:link, a:visited {
         color: ${link} !important;
      }
      p, li, blockquote, dd {
         line-height: ${look.lineHeight} !important;
         -webkit-hyphens: ${hyphens} !important;
         hyphens: ${hyphens} !important;
         widows: 2;
      }
      pre {
         white-space: pre-wrap !important;
      }
      ::highlight(found), ::highlight(asked) {
         background: ${mark};
         color: ${ink};
      }
   `
   return [before, after]
}
