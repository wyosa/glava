import type { Role } from '#shared/roles'
import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { api } from '~/lib/api'
import { authClient } from '~/lib/auth'

const key = ['users']

export function useUsers() {
   const cache = useQueryCache()
   const onSettled = async () => cache.invalidateQueries({ key })

   const {
      data: users,
      error,
      refetch,
   } = useQuery({
      key,
      query: async () => {
         const { users: list } = await authClient.admin.listUsers({ query: { limit: 500, sortBy: 'createdAt' } })
         // The types of the plugin leave out the fields we have added.
         return list as ((typeof list)[number] & { approved: boolean })[]
      },
   })
   const setRole = useMutation({
      mutation: async (change: { userId: string; role: Role }) => authClient.admin.setRole(change),
      onSettled,
   })
   const setBan = useMutation({
      mutation: async ({ userId, banned }: { userId: string; banned: boolean }) => {
         await (banned ? authClient.admin.banUser({ userId }) : authClient.admin.unbanUser({ userId }))
      },
      onSettled,
   })
   const approve = useMutation({
      mutation: async (id: string) => parseResponse(api.people[':id'].approval.$put({ param: { id } })),
      onSettled,
   })
   return { users, error, refetch, setRole, setBan, approve }
}
