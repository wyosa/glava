import { afterAll, beforeAll } from 'bun:test'

// playModel stands in for OpenRouter while the tests of a file run. It is shown the material and the instructions of a question and tells what
// the model says; a Response takes the place of the whole answer.
export function playModel(answer: (material: string, instructions: string) => unknown): void {
   const realFetch = globalThis.fetch
   const play = async (input: string | URL | Request, init?: RequestInit) => {
      if (!String(input).startsWith('https://openrouter.ai/')) {
         return realFetch(input, init)
      }
      const { messages } = JSON.parse(String(init?.body)) as { messages: { content: string }[] }
      const said = answer(messages[1]?.content ?? '', messages[0]?.content ?? '')
      return said instanceof Response ? said : Response.json({ choices: [{ message: { content: JSON.stringify(said) } }] })
   }
   beforeAll(() => {
      globalThis.fetch = Object.assign(play, { preconnect: realFetch.preconnect })
   })
   afterAll(() => {
      globalThis.fetch = realFetch
   })
}
