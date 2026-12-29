export function fileUrl(id: string): string {
   return `/api/files/${id}`
}

export function downloadUrl(id: string): string {
   return `/api/files/${id}?download`
}
