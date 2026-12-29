import { storage } from '../../core/storage'

const types: Record<string, string> = {
   epub: 'application/epub+zip',
   mp3: 'audio/mpeg',
   m4a: 'audio/mp4',
   m4b: 'audio/mp4',
   aac: 'audio/aac',
   jpg: 'image/jpeg',
   png: 'image/png',
   webp: 'image/webp',
   mp4: 'video/mp4',
}

// sendFile answers with the file or the part of it the player asks for: Safari plays no audio without ranges.
export async function sendFile(
   key: Parameters<typeof storage.open>[0],
   range?: string,
   headers: Record<string, string> = {},
): Promise<Response> {
   const answer = await storage.open(key, range)
   if (answer.ok) {
      const type = types[key.split('.').pop() ?? ''] ?? 'application/octet-stream'
      for (const [name, value] of Object.entries({ 'accept-ranges': 'bytes', 'content-type': type, ...headers })) {
         answer.headers.set(name, value)
      }
   }
   return answer
}
