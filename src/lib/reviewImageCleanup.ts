import { getSupabaseClient } from './supabase'

// Best effort: committed DB deletions remain successful when Storage is offline.
// Failed jobs stay in the database for the next session/online event/timer.
export async function flushReviewImageCleanup(): Promise<void> {
  try {
    const client = getSupabaseClient()
    const { data, error } = await client.rpc('list_review_image_cleanup')
    if (error || !data?.length) return
    const paths = (data as { storage_path: string }[]).map(
      (job) => job.storage_path,
    )
    const result = await client.storage.from('review-images').remove(paths)
    if (result.error) return
    // The RPC also checks object absence: a 200 response alone isn't proof of deletion.
    await client.rpc('finish_review_image_cleanup', { p_paths: paths })
  } catch {
    // The durable outbox is intentionally left intact for retry.
  }
}
