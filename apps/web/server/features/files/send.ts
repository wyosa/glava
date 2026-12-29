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

function parseRange(header: string | undefined, size: number): { start: number; end: number } | undefined {
   const [, from, to] = header?.match(/^bytes=(\d*)-(\d*)$/) ?? []
   if (from === undefined || to === undefined || from + to === '') {
      return undefined
   }
   // «bytes=-500» asks for the last 500 bytes.
   const start = from === '' ? Math.max(0, size - Number(to)) : Number(from)
   const end = from === '' || to === '' ? size - 1 : Math.min(Number(to), size - 1)
   return { start, end }
}

// sendFile answers with the file or the part of it the player asks for: Safari plays no audio without ranges.
export async function sendFile(path: string, range?: string, headers: Record<string, string> = {}): Promise<Response> {
   const file = Bun.file(path)
   if (!(await file.exists())) {
      return new Response(null, { status: 404 })
   }
   const common = {
      'accept-ranges': 'bytes',
      'content-type': types[path.split('.').pop() ?? ''] ?? 'application/octet-stream',
      ...headers,
   }
   const part = parseRange(range, file.size)
   if (part === undefined) {
      return new Response(file.stream(), { headers: { ...common, 'content-length': String(file.size) } })
   }
   if (part.start > part.end) {
      return new Response(null, { status: 416, headers: { 'content-range': `bytes */${file.size}` } })
   }
   return new Response(file.slice(part.start, part.end + 1).stream(), {
      status: 206,
      headers: {
         ...common,
         'content-length': String(part.end - part.start + 1),
         'content-range': `bytes ${part.start}-${part.end}/${file.size}`,
      },
   })
}
