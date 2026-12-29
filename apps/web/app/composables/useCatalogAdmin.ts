import type { InferRequestType } from 'hono/client'
import type { MaybeRefOrGetter } from 'vue'
import type { BookDraft } from '~/lib/bookForm'
import { useMutation, useQuery } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { useRefreshBooks } from '~/composables/useBooks'
import { api } from '~/lib/api'

type AuthorForm = InferRequestType<(typeof api.authors)[':id']['$put']>['json']

export function useSeries() {
   return useQuery({ key: ['books', 'series'], query: async () => parseResponse(api.series.$get()) })
}

export function useBookEditing() {
   const onSettled = useRefreshBooks()
   const { mutateAsync: create } = useMutation({
      mutation: async (json: BookDraft) => parseResponse(api.books.$post({ json })),
      onSettled,
   })
   const { mutateAsync: save } = useMutation({
      mutation: async ({ id, form }: { id: string; form: BookDraft }) =>
         parseResponse(api.books[':id'].$put({ param: { id }, json: form })),
      onSettled,
   })
   const { mutateAsync: remove } = useMutation({
      mutation: async (id: string) => parseResponse(api.books[':id'].$delete({ param: { id } })),
      onSettled,
   })
   const { mutateAsync: removeFile } = useMutation({
      mutation: async (id: string) => parseResponse(api.files[':id'].$delete({ param: { id } })),
      onSettled,
   })
   const suggest = async (id: string) => parseResponse(api.editor.books[':id'].suggest.$post({ param: { id } }))
   return { create, save, remove, removeFile, suggest }
}

export function useAuthorEditing(id: MaybeRefOrGetter<string>) {
   const onSettled = useRefreshBooks()
   const param = () => ({ id: toValue(id) })
   const { mutateAsync: save } = useMutation({
      mutation: async (json: AuthorForm) => parseResponse(api.authors[':id'].$put({ param: param(), json })),
      onSettled,
   })
   const { mutateAsync: remove } = useMutation({
      mutation: async () => parseResponse(api.authors[':id'].$delete({ param: param() })),
      onSettled,
   })
   return { save, remove }
}

export type NamedKind = 'genres' | 'series'

export function useNamedEditing(kind: NamedKind) {
   const onSettled = useRefreshBooks()
   const { mutateAsync: rename } = useMutation({
      mutation: async ({ id, name }: { id: string; name: string }) =>
         parseResponse(api[':kind{genres|series}'][':id'].$put({ param: { kind, id }, json: { name } })),
      onSettled,
   })
   const { mutateAsync: remove } = useMutation({
      mutation: async (id: string) => parseResponse(api[':kind{genres|series}'][':id'].$delete({ param: { kind, id } })),
      onSettled,
   })
   return { rename, remove }
}
