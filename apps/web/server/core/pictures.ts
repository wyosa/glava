import { z } from 'zod'
import { MAX_TILT, MAX_ZOOM } from '../../shared/pictures'

const share = z.number().min(0).max(1)

export const imageAddress = z.string().regex(/^\/api\/images\/[\w-]+\.\w+$/)
export const cropFields = z.object({
   x: share,
   y: share,
   zoom: z.number().min(1).max(MAX_ZOOM),
   turns: z.number().int().min(0).max(3),
   tilt: z.number().min(-MAX_TILT).max(MAX_TILT),
   isMirrored: z.boolean(),
})
