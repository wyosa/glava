import type { ZodType } from 'zod'
import { z } from 'zod'
import { env } from './env'
import { refusal } from './errors'

const completion = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) })

// needModel refuses at once, before hours of work whose result nobody could use.
export function needModel(): void {
   if (env.openRouterKey === '') {
      throw refusal(503, 'На сервере не задан ключ OpenRouter')
   }
}

// ask gets an answer of a set shape from the model; what does not fit the shape is an error, not an answer.
// Low effort keeps a model that thinks from thinking for longer than the question is worth.
export async function ask<T>(schema: ZodType<T>, instructions: string, material: string, effort?: 'low'): Promise<T> {
   needModel()
   const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.openRouterKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
         model: env.openRouterModel,
         messages: [
            { role: 'system', content: instructions },
            { role: 'user', content: material },
         ],
         response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: z.toJSONSchema(schema) } },
         provider: { require_parameters: true },
         ...(effort && { reasoning: { effort } }),
      }),
      signal: AbortSignal.timeout(180_000),
   }).catch((error: unknown) => {
      console.error('OpenRouter', error)
      throw refusal(502, 'OpenRouter не отвечает. Попробуйте ещё раз')
   })
   if (!response.ok) {
      console.error('OpenRouter', response.status, await response.text())
      throw refusal(502, `OpenRouter не ответил (${response.status})`)
   }
   try {
      const { choices } = completion.parse(await response.json())
      return schema.parse(JSON.parse(choices[0]?.message.content ?? ''))
   } catch (error) {
      console.error(error)
      throw refusal(502, 'Модель ответила не по форме. Попробуйте ещё раз')
   }
}
