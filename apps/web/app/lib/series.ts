import { decimal } from '~/lib/format'
import { t } from '~/lib/i18n'

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'] as const

interface Numbered {
   seriesNumber: number | null
}

// numberInSeries writes the place of a book in its series: Book 2.
export function numberInSeries(number: number | null | undefined): string {
   return typeof number === 'number' ? t('book.number', { n: decimal(number) }) : ''
}

// placeInSeries says the same in a sentence: Second in the series. A long series and a story between two books, which is 1.5,
// keep the digits: Book 11 in the series.
export function placeInSeries(number: number): string {
   const ordinal = ORDINALS[number - 1]
   return t('book.placeInSeries', { place: ordinal ? t(`book.ordinals.${ordinal}`) : numberInSeries(number) })
}

// nextInSeries is the closest book after this one. Without a number nobody knows what comes next.
export function nextInSeries<Other extends Numbered>({
   seriesNumber,
   inSeries,
}: Numbered & { inSeries: Other[] }): Other | undefined {
   return seriesNumber === null
      ? undefined
      : inSeries.find((other) => other.seriesNumber !== null && other.seriesNumber > seriesNumber)
}
