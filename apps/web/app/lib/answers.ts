import type { ClientResponse } from 'hono/client'
import type { Said } from '#shared/answers'
import { DetailedError, parseResponse } from 'hono/client'

// readAnswer gives the words of the server as they come and fails when the answer is not whole. Safari does not walk
// through a stream by itself, hence the reader.
export async function* readAnswer(response: ClientResponse<unknown>): AsyncGenerator<string> {
   if (!response.ok || response.body === null) {
      await parseResponse(response)
      return
   }
   const reader = (response.body as ReadableStream<Uint8Array>).getReader()
   const decoder = new TextDecoder()
   let rest = ''
   for (let part = await reader.read(); !part.done; part = await reader.read()) {
      const events = (rest + decoder.decode(part.value, { stream: true })).split('\n\n')
      rest = events.pop() ?? ''
      for (const event of events) {
         const said = JSON.parse(event.replace(/^data: /, '')) as Said
         if (said.type === 'end') {
            return
         }
         if (said.type === 'refusal') {
            throw new DetailedError(said.reason.code, { detail: { data: said.reason } })
         }
         yield said.text
      }
   }
   throw new Error('The answer was cut off')
}

interface Words {
   text: string
   isStrong: boolean
}
export interface Block {
   type: 'title' | 'text' | 'item'
   words: Words[]
}

// A mark whose pair has not come yet stays out of sight: the answer is drawn while it is written.
const wordsOf = (line: string): Words[] =>
   line
      .split('**')
      .map((text, i) => ({ text, isStrong: i % 2 === 1 }))
      .filter(({ text }) => text !== '')

// blocksOf reads the few marks the model is allowed: a title, a line of a list and bold words.
export function blocksOf(answer: string): Block[] {
   const lines = answer
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => !/^[#*-]*$/.test(line))
   return lines.map((line): Block => {
      const [, title] = /^#+\s+(.*)/.exec(line) ?? []
      if (title !== undefined) {
         return { type: 'title', words: [{ text: title.replaceAll('**', ''), isStrong: false }] }
      }
      const [, item] = /^[*•-]\s+(.*)/.exec(line) ?? []
      return item === undefined ? { type: 'text', words: wordsOf(line) } : { type: 'item', words: wordsOf(item) }
   })
}

export const plainText = (answer: string): string =>
   blocksOf(answer)
      .map(({ type, words }) => `${type === 'item' ? '– ' : ''}${words.map(({ text }) => text).join('')}`)
      .join('\n\n')
