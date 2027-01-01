import type { RecapLength } from '../../../shared/answers'
import type { LetterSpan, TextPlace } from '../../../shared/links'
import type { Locale } from '../../../shared/locales'
import type { Message } from '../../core/openrouter'
import type { RecapKey } from './store'
import { readEpub } from '../../core/epub'
import { refusal } from '../../core/errors'
import { tell } from '../../core/openrouter'
import { bookKey, storage } from '../../core/storage'
import { findCard } from '../catalog/service'
import { listFiles } from '../files/service'
import { explainTask, recapTask, rules } from './prompts'
import { findRecap, saveRecap } from './store'
import { around, MARKS, mentions, textBefore } from './text'

// Every answer costs money, and a page left open with a script in it must not spend all of it.
const HOUR = 60 * 60 * 1000
const MOST_IN_HOUR = 60
const asked = new Map<string, number[]>()

function countQuestion(userId: string): void {
   const recent = (asked.get(userId) ?? []).filter((at) => at > Date.now() - HOUR)
   if (recent.length >= MOST_IN_HOUR) {
      throw refusal(429, 'tooManyQuestions')
   }
   asked.set(userId, [...recent, Date.now()])
}

// Who asks once asks again soon, and to unpack the book every time takes longer than the model needs for its first word.
const MOST_KEPT = 4
const kept = new Map<string, Promise<string[]>>()

async function readTexts(bookId: string, textId: string): Promise<string[]> {
   const file = listFiles(bookId, 'epub').find(({ id }) => id === textId)
   if (file === undefined) {
      throw refusal(404, 'textGone')
   }
   const reading = kept.get(textId) ?? storage.withFile(bookKey(file.path), async (path) => (await readEpub(path)).texts)
   // The one that was asked about last goes to the end of the line.
   kept.delete(textId)
   kept.set(textId, reading)
   for (const old of [...kept.keys()].slice(0, -MOST_KEPT)) {
      kept.delete(old)
   }
   return reading.catch((error: unknown) => {
      console.error(error)
      kept.delete(textId)
      // The reader opens files this cannot read.
      throw refusal(422, 'fileDamaged')
   })
}

// Who reads what, and as far as where.
export interface Reading {
   userId: string
   bookId: string
   textId: string
   locale: Locale
}

function nameOf({ userId, bookId }: Reading): string {
   const card = findCard(userId, bookId)
   return card === undefined ? '' : `The book: "${card.title}", ${card.authors}\n\n`
}

// In all texts of the app the dash is a short one.
async function* withShortDashes(words: AsyncIterable<string>): AsyncGenerator<string> {
   for await (const word of words) {
      yield word.replaceAll('—', '–')
   }
}

const answer = (reading: Reading, messages: Message[], asking: Parameters<typeof tell>[1]) => {
   countQuestion(reading.userId)
   return withShortDashes(tell([{ role: 'system', content: rules(reading.locale) }, ...messages], asking))
}

const bookSoFar = (reading: Reading, text: string): Message => ({
   role: 'user',
   content: `${nameOf(reading)}What I have read so far:\n${text}`,
})

// explain needs only what stands around the fragment and what was said of it before, so its answer is there at once.
export async function* explain(
   reading: Reading,
   { quote, letters, seen }: Fragment & { seen: TextPlace },
   signal: AbortSignal,
): AsyncGenerator<string> {
   const texts = await readTexts(reading.bookId, reading.textId)
   const earlier = mentions(texts, letters, quote)
   const content = [
      `${nameOf(reading)}The place in the text, with the fragment between ${MARKS.join(' and ')}:\n${around(texts, letters, seen)}`,
      ...(earlier.length > 0 ? [`Earlier in the book:\n${earlier.map((place) => `…${place}…`).join('\n')}`] : []),
      explainTask(reading.locale, quote),
   ]
   yield* answer(reading, [{ role: 'user', content: content.join('\n\n') }], { signal })
}

export interface Turn {
   question: string
   answer: string
}

// Words the person has selected, and where they stand.
export interface Fragment {
   quote: string
   letters: LetterSpan
}

export async function* answerQuestion(
   reading: Reading,
   { question, fragment, seen, turns }: { question: string; fragment?: Fragment | undefined; seen: TextPlace; turns: Turn[] },
   signal: AbortSignal,
): AsyncGenerator<string> {
   const texts = await readTexts(reading.bookId, reading.textId)
   const about =
      fragment === undefined
         ? ''
         : `I ask about this fragment: "${fragment.quote}"\nIt stands here, between ${MARKS.join(' and ')}:\n${around(texts, fragment.letters, seen)}\n\nMy question: `
   const messages: Message[] = [
      bookSoFar(reading, textBefore(texts, seen)),
      ...turns.flatMap((turn): Message[] => [
         { role: 'user', content: turn.question },
         { role: 'assistant', content: turn.answer },
      ]),
      { role: 'user', content: `${about}${question}` },
   ]
   yield* answer(reading, messages, { effort: 'low', signal })
}

// retell keeps what it has told: the same chapter gives the same retelling to everybody, at once and for nothing. isAnew is
// for a person who did not like it.
export async function* retell(
   reading: Reading,
   { until, length, isAnew }: { until: TextPlace; length: RecapLength; isAnew: boolean },
   signal: AbortSignal,
): AsyncGenerator<string> {
   const texts = await readTexts(reading.bookId, reading.textId)
   const key: RecapKey = { fileId: reading.textId, until, length, locale: reading.locale }
   const known = isAnew ? undefined : findRecap(key)
   if (known !== undefined) {
      yield known
      return
   }
   const text = textBefore(texts, until)
   if (!/\p{L}/u.test(text)) {
      throw refusal(409, 'nothingRead')
   }
   // Without a thought a model mixes up people and events of so long a text. It takes a second or two.
   const words = answer(reading, [bookSoFar(reading, text), { role: 'user', content: recapTask(length) }], {
      effort: 'low',
      signal,
   })
   let told = ''
   for await (const word of words) {
      told += word
      yield word
   }
   saveRecap(key, told)
}
