import { afterAll, beforeAll } from 'bun:test'

// written is an answer that comes word by word, as the reader asks for it.
export const written = (...words: string[]): Response =>
   new Response(
      [
         ': a comment that keeps the line open',
         ...words.map((content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}`),
         'data: [DONE]',
         '',
      ].join('\n\n'),
   )

// playModel stands in for OpenRouter while the tests of a file run. It is shown the material, the instructions and every
// message of a question and tells what the model says; a Response takes the place of the whole answer.
export function playModel(answer: (material: string, instructions: string, messages: string[]) => unknown): void {
   const realFetch = globalThis.fetch
   const play = async (input: string | URL | Request, init?: RequestInit) => {
      if (!String(input).startsWith('https://openrouter.ai/')) {
         return realFetch(input, init)
      }
      const { messages } = JSON.parse(String(init?.body)) as { messages: { content: string }[] }
      const said = answer(
         messages[1]?.content ?? '',
         messages[0]?.content ?? '',
         messages.map(({ content }) => content),
      )
      return said instanceof Response ? said : Response.json({ choices: [{ message: { content: JSON.stringify(said) } }] })
   }
   beforeAll(() => {
      globalThis.fetch = Object.assign(play, { preconnect: realFetch.preconnect })
   })
   afterAll(() => {
      globalThis.fetch = realFetch
   })
}
