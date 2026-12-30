import { useOutletContext } from 'react-router'
import type { AdminSummary } from '../api/admin'

export type AdminContext = {
  /** Null while the counts aren't known. */
  summary: AdminSummary | null
  /** Call it after a change that affects the counts. */
  reloadSummary: () => void
}

/** What AdminLayout shares with the admin pages. */
export function useAdminContext(): AdminContext {
  return useOutletContext<AdminContext>()
}
