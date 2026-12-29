import type { Card } from '~/lib/types'
import { decimal } from '~/lib/format'

interface InSeries {
   seriesNumber: number | null
   inSeries: Card[]
}

// numberInSeries writes the place of a book in its series: «Книга 2».
export function numberInSeries(number: number | null | undefined): string {
   return typeof number === 'number' ? `Книга ${decimal(number)}` : ''
}

// nextInSeries is the closest book after this one. Without a number nobody knows what comes next.
export function nextInSeries({ seriesNumber, inSeries }: InSeries): Card | undefined {
   return seriesNumber === null
      ? undefined
      : inSeries.find((other) => other.seriesNumber !== null && other.seriesNumber > seriesNumber)
}
