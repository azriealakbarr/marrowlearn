import type { SessionPersistence } from '../../core/engine/sessionController'
import type { CardProgress, SessionLog } from '../../core/types'

/** In-memory persistence, used when IndexedDB is unavailable (e.g. some private browsing modes). */
export function createMemoryPersistence(): SessionPersistence {
  const progress = new Map<string, CardProgress>()
  const sessions: SessionLog[] = []
  return {
    getAllProgress: async () => [...progress.values()],
    async putProgress(p) {
      progress.set(p.cardId, p)
    },
    async saveSession(log) {
      sessions.push(log)
    },
  }
}
