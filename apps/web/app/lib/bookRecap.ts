import type { TextPlace } from '#shared/links'
import type { ReadSection } from '~/lib/bookSearch'
import { lettersIn } from '~/lib/bookSearch'
import { sum } from '~/lib/numbers'

// Less than a page is the title and a motto, and there is nothing to retell yet.
const FEWEST = 1200

export interface RecapPoint {
   // Empty when the retelling goes up to the open page.
   chapter: string
   until: TextPlace
}

// recapPoint finds the beginning of the chapter a person is in. In the first chapter, and in a book without contents, the
// open page takes its place. It answers with nothing at the very beginning of a book.
export function recapPoint(sections: ReadSection[], seen: TextPlace): RecapPoint | undefined {
   const totals = sections.map(({ text }) => lettersIn(text))
   const before = ({ section, at }: TextPlace) => sum(totals.slice(0, section)) + at * (totals[section] ?? 0)
   // The first line of a section is the chapter that goes on from the one before.
   const starts = sections.flatMap(({ section, text, chapters }) =>
      chapters
         .filter(({ at }) => at >= 0)
         .map(({ title, at }) => ({
            chapter: title,
            until: { section, at: lettersIn(text.slice(0, at)) / Math.max(1, totals[section] ?? 0) },
         })),
   )
   const now = starts.findLast(
      ({ until: { section, at } }) => section < seen.section || (section === seen.section && at < seen.at),
   )
   if (now !== undefined && before(now.until) >= FEWEST) {
      return now
   }
   return before(seen) >= FEWEST ? { chapter: '', until: seen } : undefined
}
