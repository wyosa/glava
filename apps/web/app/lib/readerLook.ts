export const THEMES = ['light', 'sepia', 'gray', 'dark'] as const
export type Theme = (typeof THEMES)[number]
export const FONTS = ['literata', 'source', 'lora', 'merriweather', 'garamond', 'wix'] as const
export type Font = (typeof FONTS)[number]
type Flow = 'paginated' | 'scrolled'

export interface ReaderLook {
   theme: Theme
   // Until the person chooses a theme in the reader, a book is as light or dark as the app.
   hasOwnTheme: boolean
   // A page can only be darker than the screen shows it: 100 leaves it alone.
   brightness: number
   font: Font
   size: number
   lineHeight: number
   // Pixels at both sides of the text on a phone.
   margin: number
   // A share of a wide screen, its own for pages and for scrolling; null until the person chooses.
   width: Record<Flow, number | null>
   flow: Flow
   isJustified: boolean
   isHyphenated: boolean
}

export const defaultLook: ReaderLook = {
   theme: 'light',
   hasOwnTheme: false,
   brightness: 100,
   font: 'literata',
   size: 100,
   lineHeight: 1.5,
   margin: 24,
   width: { paginated: null, scrolled: null },
   flow: 'paginated',
   isJustified: true,
   isHyphenated: true,
}

// readLook completes a look kept by an older version. That one wrote 'light' for whoever had not chosen anything, so only
// another theme is a choice.
export function readLook(text: string): ReaderLook {
   const kept = JSON.parse(text) as Partial<ReaderLook>
   return { ...defaultLook, hasOwnTheme: (kept.theme ?? 'light') !== 'light', ...kept }
}

export const inApp = (look: ReaderLook, isDark: boolean): ReaderLook =>
   look.hasOwnTheme ? look : { ...look, theme: isDark ? 'dark' : 'light' }

export const isDefault = (look: ReaderLook) => JSON.stringify(inApp(look, false)) === JSON.stringify(defaultLook)

// The same colours as in main.css: the frame of a book does not see the styles of the page.
export const themeColors: Record<Theme, { page: string; ink: string; link: string; mark: string }> = {
   light: { page: '#ffffff', ink: '#14182e', link: '#2a62af', mark: '#ffe08a' },
   sepia: { page: '#f7f0e0', ink: '#41362a', link: '#8a4b14', mark: '#f0c96a' },
   gray: { page: '#47484c', ink: '#e6e6ea', link: '#b4ccff', mark: '#7a6420' },
   dark: { page: '#07090f', ink: '#c9cad3', link: '#9aa0ff', mark: '#5c4a12' },
}

// The colour of the bar with the clock lies over the shade that turns the brightness down, so it is the colour the page has
// under that shade. Counted here, because theme-color does not understand color-mix().
export function barColor({ theme, brightness }: ReaderLook): string {
   const channels = themeColors[theme].page.match(/\w\w/g) ?? []
   return `rgb(${channels.map((channel) => Math.round((Number.parseInt(channel, 16) * brightness) / 100)).join(', ')})`
}

interface Size {
   width: number
   height: number
}

// The widest text until the person chooses: two pages side by side or one column of comfortable lines.
const WIDEST: Record<Flow, number> = { paginated: 1400, scrolled: 680 }
const NARROWEST = 400
const SIDE = 64
// Two pages stand side by side on a wide screen and on a phone that lies.
const SPREAD_WIDTH = 960
const SPREAD_RATIO = 1.5
// Without this much between them two pages read as one.
const SPREAD_SIDE = 24

// A phone in any position: there the text takes the whole width, and the person sets its margins.
export const isPhone = ({ width, height }: Size) => width < 768 || height < 500

const sideOf = (look: ReaderLook, size: Size) => (isPhone(size) ? look.margin : Math.min(SIDE, size.width * 0.07))

// narrowestShare and shareOf count in percents of the screen.
export const narrowestShare = (width: number) => Math.min(100, Math.ceil((NARROWEST / width) * 100))

export function shareOf(look: ReaderLook, size: Size): number {
   if (isPhone(size)) {
      return 100
   }
   const sides = look.flow === 'scrolled' ? 2 : 1
   const share = look.width[look.flow] ?? Math.round(((WIDEST[look.flow] + sides * sideOf(look, size)) / size.width) * 100)
   return Math.min(100, Math.max(narrowestShare(size.width), share))
}

function verticalMargin(size: Size): number {
   if (size.height < 500) {
      return 40
   }
   return isPhone(size) ? 56 : 72
}

interface PageLayout {
   columns: number
   // The widest column in pixels, with half of the space to its neighbour at each side when the book is cut into pages.
   column: number
   // The space at the sides and between the pages, in percents, as foliate counts it.
   gap: number
   // The space over and under the text, in pixels.
   margin: number
}

// The header of the reader is a little lower than that.
const HEADER = 72

export interface ScrolledLayout {
   // The width of the text in pixels.
   column: number
   // The space over a section, which is also how far from the top of the screen a place opens.
   lead: number
}

// bar is how much of the top lies under the clock of a phone: the text scrolls there, but does not begin there.
export const scrolledLayout = (look: ReaderLook, size: Size, bar = 0): ScrolledLayout => ({
   column: (size.width * shareOf(look, size)) / 100 - 2 * sideOf(look, size),
   lead: HEADER + bar,
})

export function pageLayout(look: ReaderLook, size: Size): PageLayout {
   const { width, height } = size
   const margin = verticalMargin(size)
   const total = (width * shareOf(look, size)) / 100
   const side = sideOf(look, size)
   const isSpread = width > height && (total >= SPREAD_WIDTH || total >= height * SPREAD_RATIO)
   const columns = isSpread ? 2 : 1
   const space = isSpread ? Math.max(SPREAD_SIDE, side) : side
   return { columns, column: (total - space) / columns, gap: (space / total) * 100, margin }
}
