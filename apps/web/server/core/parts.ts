import { z } from 'zod'

// A long list goes out in parts: the person asks for the next one when they come to it. The number is the place the part
// starts from, and every answer names the next one.
export const part = z.object({
   from: z
      .string()
      .regex(/^\d{1,9}$/)
      .default('0')
      .transform(Number),
})
