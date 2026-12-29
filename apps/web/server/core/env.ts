import { resolve } from 'node:path'
import process from 'node:process'

const isDev = process.env.NODE_ENV !== 'production'

// A line of .env left empty is the same as none.
const optional = (name: string): string | undefined => (process.env[name] === '' ? undefined : process.env[name])

// A value every production start must name itself; development falls back to a local one.
function required(name: string, devValue: string): string {
   const value = optional(name)
   if (value !== undefined) {
      return value
   }
   if (!isDev) {
      throw new Error(`Set ${name}`)
   }
   return devValue
}

function credentials(name: string): { clientId: string; clientSecret: string } | undefined {
   const clientId = optional(`${name}_CLIENT_ID`)
   const clientSecret = optional(`${name}_CLIENT_SECRET`)
   return clientId !== undefined && clientSecret !== undefined ? { clientId, clientSecret } : undefined
}

export const env = {
   isDev,
   appUrl: required('APP_URL', 'http://localhost:3100'),
   authSecret: required('AUTH_SECRET', 'development-only-secret-of-glava-app'),
   dataDir: resolve(required('DATA_DIR', '../../data')),
   google: credentials('GOOGLE'),
   github: credentials('GITHUB'),
   telegram: credentials('TELEGRAM'),
   openRouterKey: optional('OPENROUTER_API_KEY') ?? '',
   openRouterModel: optional('OPENROUTER_MODEL') ?? 'deepseek/deepseek-v4.1-flash-1214',
   // The recognizer of apps/asr and the folder of its models.
   asrCommand: resolve(optional('ASR_COMMAND') ?? '../asr/target/release/asr'),
   asrModels: resolve(optional('ASR_MODELS') ?? '../../data/models'),
}
