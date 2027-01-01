import type { ZodType } from 'zod'
import { z } from 'zod'
import { env } from './env'
import { refusal } from './errors'

const completion = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) })

export const hasModel = (): boolean => env.openRouterKey !== ''

// needModel refuses at once, before hours of work whose result nobody could use.
export function needModel(): void {
   if (!hasModel()) {
      throw refusal(503, 'modelKeyMissing')
   }
}

interface Asking {
   // Low effort keeps a model that thinks from thinking for longer than the question is worth.
   effort?: 'low'
   // Nobody waits for the answer any more: a question that is taken back costs no more tokens.
   signal?: AbortSignal | undefined
}

async function request(body: object, signal?: AbortSignal): Promise<Response> {
   needModel()
   const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.openRouterKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: env.openRouterModel, ...body }),
      signal: AbortSignal.any([AbortSignal.timeout(180_000), ...(signal ? [signal] : [])]),
   }).catch((error: unknown) => {
      console.error('OpenRouter', error)
      throw refusal(502, 'modelSilent')
   })
   if (!response.ok) {
      console.error('OpenRouter', response.status, await response.text())
      throw refusal(502, 'modelRefused', { status: response.status })
   }
   return response
}

// ask gets an answer of a set shape from the model; what does not fit the shape is an error, not an answer.
export async function ask<T>(
   schema: ZodType<T>,
   instructions: string,
   material: string,
   { effort, signal }: Asking = {},
): Promise<T> {
   const response = await request(
      {
         messages: [
            { role: 'system', content: instructions },
            { role: 'user', content: material },
         ],
         response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: z.toJSONSchema(schema) } },
         provider: { require_parameters: true },
         ...(effort && { reasoning: { effort } }),
      },
      signal,
   )
   try {
      const { choices } = completion.parse(await response.json())
      return schema.parse(JSON.parse(choices[0]?.message.content ?? ''))
   } catch (error) {
      console.error(error)
      throw refusal(502, 'modelBadAnswer')
   }
}

export interface Message {
   role: 'system' | 'user' | 'assistant'
   content: string
}

const piece = z.object({
   error: z.unknown().optional(),
   choices: z.array(z.object({ delta: z.object({ content: z.string().nullish() }) })).default([]),
})
// Nobody reads an answer longer than this, thoughts and all, and a model that repeats itself would never stop.
const MOST_TOKENS = 8000

// readPieces cuts the stream into its events. Between them come comments, which only keep the line open.
async function* readPieces(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
   const decoder = new TextDecoder()
   let rest = ''
   for await (const bytes of body) {
      const lines = (rest + decoder.decode(bytes, { stream: true })).split('\n')
      rest = lines.pop() ?? ''
      for (const line of lines) {
         if (line.startsWith('data: ') && !line.startsWith('data: [DONE]')) {
            yield line.slice('data: '.length)
         }
      }
   }
}

// tell passes on the words of the model as they come: a person reads them at once and does not wait for the last one.
// Without an effort the model does not think first.
export async function* tell(messages: Message[], { effort, signal }: Asking = {}): AsyncGenerator<string> {
   const reasoning = effort ? { effort } : { enabled: false }
   const { body } = await request({ messages, stream: true, max_tokens: MOST_TOKENS, reasoning }, signal)
   let isSilent = true
   try {
      for await (const event of readPieces(body!)) {
         const { error, choices } = piece.parse(JSON.parse(event))
         if (error !== undefined) {
            throw new Error(JSON.stringify(error))
         }
         const words = choices[0]?.delta.content ?? ''
         if (words !== '') {
            isSilent = false
            yield words
         }
      }
   } catch (error) {
      console.error('OpenRouter', error)
      throw refusal(502, 'modelSilent')
   }
   if (isSilent) {
      throw refusal(502, 'modelSilent')
   }
}
