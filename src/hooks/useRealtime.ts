import { useContext } from 'react'
import { RealtimeContext, sharedTables, type SharedRealtimeTable } from '../lib/realtimeContext'

export function useRealtime(...tables: SharedRealtimeTable[]) {
  const revisions = useContext(RealtimeContext)
  if (!revisions) {
    throw new Error('useRealtime은 RealtimeProvider 안에서 사용해야 합니다.')
  }

  const watched: readonly SharedRealtimeTable[] = tables.length ? tables : sharedTables
  return watched.reduce((total, table) => total + revisions[table], 0)
}
