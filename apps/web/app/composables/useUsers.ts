import type { Role } from '#shared/roles'
import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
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
      query: async () => (await authClient.admin.listUsers({ query: { limit: 500, sortBy: 'createdAt' } })).users,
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
   return { users, error, refetch, setRole, setBan }
}
