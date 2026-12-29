import { bookPath } from './disk'

// soundInput names a recording to ffmpeg. It goes by the content of a file, not by its name, and it knows playlists too:
// those would lead it to other files of the server. So it may only take what the app takes.
export const soundInput = (name: string): string[] => [
   ...['-protocol_whitelist', 'file', '-format_whitelist', 'mp3,mov,aac'],
   ...['-i', bookPath(name)],
]
