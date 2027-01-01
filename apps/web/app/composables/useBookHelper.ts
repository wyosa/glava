import type { ClientResponse } from 'hono/client'
import type { MaybeRefOrGetter } from 'vue'
import type { RecapLength } from '#shared/answers'
import type { TextPlace } from '#shared/links'
import type { RecapPoint } from '~/lib/bookRecap'
import type { Picked } from '~/lib/bookSelection'
import { useQuery } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { LONGEST_QUOTE, MOST_TURNS } from '#shared/answers'
import { readAnswer } from '~/lib/answers'
import { api } from '~/lib/api'
import { errorText } from '~/lib/errors'
import { locale, t } from '~/lib/i18n'

// A question and what the model has answered to it so far.
export interface Exchange {
   id: number
   kind: 'explain' | 'question' | 'recap'
   // The words of the book it is about.
   quote: string
   // What stands over the answer, and as far as where a retelling goes.
   title: string
   hint: string
   text: string
   isBusy: boolean
   error: string
}

interface Running {
   exchange: Exchange
   // The same question gets the same answer.
   key: string
   send: (signal: AbortSignal, isAnew: boolean) => Promise<ClientResponse<unknown>>
   stop: AbortController
}

// useBookHelper asks the model about the book that is open. seen tells how far the person has come: the server shows the
// model nothing after that, so an answer gives nothing away. The answers live as long as the reader is open.
export function useBookHelper(bookId: string, textId: MaybeRefOrGetter<string | undefined>, seen: () => TextPlace | undefined) {
   const { data } = useQuery({ key: ['answers'], query: async () => parseResponse(api.answers.$get()), staleTime: Infinity })
   const exchanges = ref<Exchange[]>([])
   const running = new Map<number, Running>()
   let last = 0

   async function run(task: Running, isAnew = false): Promise<void> {
      const { exchange } = task
      const stop = new AbortController()
      task.stop = stop
      Object.assign(exchange, { text: '', error: '', isBusy: true })
      try {
         for await (const words of readAnswer(await task.send(stop.signal, isAnew))) {
            exchange.text += words
         }
      } catch (error) {
         if (!stop.signal.aborted) {
            exchange.error = errorText(error)
         }
      } finally {
         // Another try may have begun meanwhile.
         if (task.stop === stop) {
            exchange.isBusy = false
         }
      }
   }

   type About = Pick<Exchange, 'kind'> & Partial<Pick<Exchange, 'quote' | 'title' | 'hint'>>
   function begin(about: About, send: Running['send'], key = ''): number {
      last += 1
      exchanges.value.push({ id: last, quote: '', title: '', hint: '', ...about, text: '', error: '', isBusy: true })
      const task = { exchange: exchanges.value.at(-1)!, key, send, stop: new AbortController() }
      running.set(last, task)
      void run(task)
      return last
   }

   // The place is the one at the moment of the question: a second try tells no more than the first would have.
   const reading = () => ({ textId: toValue(textId) ?? '', locale: locale.value })
   const param = { book: bookId }
   const placeNow = (): TextPlace => seen() ?? { section: 0, at: 0 }
   // Two wide pages hold more than the server takes. It finds the rest by the place.
   const quoteOf = (text: string) => text.slice(0, LONGEST_QUOTE)

   function explain({ text, letters }: Picked): number {
      const json = { ...reading(), quote: quoteOf(text), letters, seen: placeNow() }
      return begin({ kind: 'explain', quote: text }, async (signal) =>
         api.answers[':book'].explain.$post({ param, json }, { init: { signal } }),
      )
   }

   // turns are the earlier exchanges the question goes on from.
   function ask(question: string, { about, turns = [] }: { about?: Picked | undefined; turns?: Exchange[] } = {}): number {
      const json = {
         ...reading(),
         question,
         ...(about && { fragment: { quote: quoteOf(about.text), letters: about.letters } }),
         seen: placeNow(),
         turns: turns
            .filter(({ text, isBusy }) => text !== '' && !isBusy)
            .slice(-MOST_TURNS)
            .map((turn) => ({ question: turn.title === '' ? quoteOf(turn.quote) : turn.title, answer: turn.text })),
      }
      return begin({ kind: 'question', quote: about?.text ?? '', title: question }, async (signal) =>
         api.answers[':book'].question.$post({ param, json }, { init: { signal } }),
      )
   }

   function retell(length: RecapLength, { chapter, until }: RecapPoint): void {
      const json = { ...reading(), until, length }
      const key = JSON.stringify(json)
      const known = [...running.values()].find((task) => task.key === key)?.exchange
      // It is here already, only further down.
      if (known !== undefined) {
         exchanges.value = [...exchanges.value.filter(({ id }) => id !== known.id), known]
         if (known.error !== '') {
            repeat(known.id)
         }
         return
      }
      const hint = chapter === '' ? t('helper.untilHere') : t('helper.untilThis', { chapter })
      begin(
         { kind: 'recap', title: t(`helper.recaps.${length}`), hint },
         async (signal, isAnew) => api.answers[':book'].recap.$post({ param, json: { ...json, isAnew } }, { init: { signal } }),
         key,
      )
   }

   function repeat(id: number, isAnew = false): void {
      const task = running.get(id)
      if (task !== undefined) {
         task.stop.abort()
         void run(task, isAnew)
      }
   }

   const stop = (id: number) => running.get(id)?.stop.abort()

   onScopeDispose(() => {
      running.forEach((task) => {
         task.stop.abort()
      })
   })

   return reactive({ isOn: computed(() => data.value?.isOn === true), exchanges, explain, ask, retell, repeat, stop })
}

export type BookHelper = ReturnType<typeof useBookHelper>
