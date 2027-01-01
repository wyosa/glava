import type { Role } from '#shared/roles'
import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { api } from '~/lib/api'
import { authClient } from '~/lib/auth'

const key = ['users']

export function useUsers() {
   const cache = useQueryCache()
   const onSettled = async () => cache.invalidateQueries({ key })

   const { data, error, refetch } = useQuery({
      key,
      query: async () => {
         // The newest come first: those who wait for an answer are among them.
         const query = { limit: 500, sortBy: 'createdAt', sortDirection: 'desc' } as const
         const { users, total } = await authClient.admin.listUsers({ query })
         // The types of the plugin leave out the fields we have added.
         return { users: users as ((typeof users)[number] & { approved: boolean })[], total }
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
   const remove = useMutation({
      mutation: async (id: string) => parseResponse(api.people[':id'].$delete({ param: { id } })),
      // The open invites of a person go with them.
      onSettled: async () => Promise.all([onSettled(), cache.invalidateQueries({ key: ['invites'] })]),
   })
   const users = computed(() => data.value?.users)
   const total = computed(() => data.value?.total)
   return { users, total, error, refetch, setRole, setBan, approve, remove }
}
