import { useEffect, useState, type PropsWithChildren } from 'react'
import {
  RealtimeContext,
  sharedTables,
  type Revisions,
  type SharedRealtimeTable,
} from '../lib/realtimeContext'
import { getSupabaseClient } from '../lib/supabase'

export function RealtimeProvider({ children, userId }: PropsWithChildren<{ userId: string }>) {
  const [revisions, setRevisions] = useState<Revisions>({
    restaurants: 0,
    reviews: 0,
    review_photos: 0,
    profiles: 0,
  })

  useEffect(() => {
    const supabase = getSupabaseClient()
    const channel = supabase.channel(`shared-app-data-${userId}`)
    const pending = new Set<SharedRealtimeTable>()
    let active = true
    let timer: number | undefined

    function queue(...tables: SharedRealtimeTable[]) {
      if (!active) return
      for (const table of tables) pending.add(table)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const changed = [...pending]
        pending.clear()
        setRevisions((previous) => {
          const next = { ...previous }
          for (const table of changed) next[table]++
          return next
        })
      }, 120)
    }

    for (const table of sharedTables) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => queue(table))
    }
    channel.subscribe((status) => {
      // Include updates that happened between the initial fetch and subscription.
      if (status === 'SUBSCRIBED') queue(...sharedTables)
    })

    return () => {
      active = false
      window.clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [userId])

  return <RealtimeContext.Provider value={revisions}>{children}</RealtimeContext.Provider>
}
