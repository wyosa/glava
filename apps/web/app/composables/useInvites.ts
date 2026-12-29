import type { Role } from '#shared/roles'
import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { api } from '~/lib/api'

const key = ['invites']

export function useInvites() {
   const cache = useQueryCache()
   const onSettled = async () => cache.invalidateQueries({ key })

   const { data: invites, error, refetch } = useQuery({ key, query: async () => parseResponse(api.invites.$get()) })
   const create = useMutation({
      mutation: async (role: Role) => parseResponse(api.invites.$post({ json: { role } })),
      onSettled,
   })
   const remove = useMutation({
      mutation: async (code: string) => parseResponse(api.invites[':code'].$delete({ param: { code } })),
      onSettled,
   })
   return { invites, error, refetch, create, remove }
}

export async function isInviteOpen(code: string): Promise<boolean> {
   return (await parseResponse(api.invites[':code'].$get({ param: { code } }))).open
}
