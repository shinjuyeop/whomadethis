import { createContext } from 'react'

export const sharedTables = ['restaurants', 'reviews', 'review_photos', 'profiles'] as const
export type SharedRealtimeTable = typeof sharedTables[number]
export type Revisions = Record<SharedRealtimeTable, number>

export const RealtimeContext = createContext<Revisions | null>(null)
