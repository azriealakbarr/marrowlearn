import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { advanceStreak, EMPTY_STREAK, readStreak, toDayKey, type StreakState } from '../analytics/streak'
import type { SessionPersistence } from '../engine/sessionController'
import type { CardProgress, SessionLog } from '../types'

/**
 * Per-app IndexedDB storage. Every app gets its own database (`marrowlearn:<appId>`),
 * so no key can ever collide across apps and clearing one app never touches another.
 */

export const APP_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/
const DB_PREFIX = 'marrowlearn:'
const DB_VERSION = 1

export interface DailyActivity {
  /** Local calendar day, `YYYY-MM-DD`. */
  day: string
  sessions: number
  items: number
  correct: number
  durationMs: number
}

type MetaRecord<TPrefs> = { key: 'streak'; value: StreakState } | { key: 'preferences'; value: TPrefs }

interface MarrowAppDB<TPrefs> extends DBSchema {
  progress: { key: string; value: CardProgress }
  sessions: { key: string; value: SessionLog; indexes: { byStartedAt: number } }
  activity: { key: string; value: DailyActivity }
  meta: { key: MetaRecord<TPrefs>['key']; value: MetaRecord<TPrefs> }
}

export interface AppStore<TPrefs extends object = Record<string, unknown>> extends SessionPersistence {
  readonly appId: string
  getProgress(cardId: string): Promise<CardProgress | undefined>
  getAllProgress(): Promise<CardProgress[]>
  putProgress(progress: CardProgress): Promise<void>
  putManyProgress(list: readonly CardProgress[]): Promise<void>
  /** Saves the log and updates that day's activity and the streak in one transaction. */
  saveSession(log: SessionLog): Promise<void>
  /** Newest first. */
  listSessions(limit?: number): Promise<SessionLog[]>
  /** Inclusive day range (`YYYY-MM-DD`); both bounds optional. */
  getActivity(fromDay?: string, toDay?: string): Promise<DailyActivity[]>
  /** Raw streak record. */
  getStreakState(): Promise<StreakState>
  /** Current streak as seen on `today` (0 once broken). */
  getStreak(today?: string): Promise<number>
  getPreferences(): Promise<TPrefs | undefined>
  setPreferences(preferences: TPrefs): Promise<void>
  /** Removes all of this app's data (other apps are unaffected). */
  clear(): Promise<void>
  close(): void
}

export function assertAppId(appId: string): void {
  if (!APP_ID_PATTERN.test(appId)) {
    throw new RangeError(`Invalid appId "${appId}": use a lowercase slug matching ${APP_ID_PATTERN}`)
  }
}

export function databaseName(appId: string): string {
  assertAppId(appId)
  return DB_PREFIX + appId
}

export async function openAppStore<TPrefs extends object = Record<string, unknown>>(
  appId: string,
): Promise<AppStore<TPrefs>> {
  const db: IDBPDatabase<MarrowAppDB<TPrefs>> = await openDB<MarrowAppDB<TPrefs>>(databaseName(appId), DB_VERSION, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore('progress', { keyPath: 'cardId' })
        database.createObjectStore('sessions', { keyPath: 'sessionId' }).createIndex('byStartedAt', 'summary.startedAt')
        database.createObjectStore('activity', { keyPath: 'day' })
        database.createObjectStore('meta', { keyPath: 'key' })
      }
    },
    // Another tab wants to upgrade: release our connection instead of blocking it.
    blocking() {
      db.close()
    },
  })

  async function getStreakState(): Promise<StreakState> {
    const record = await db.get('meta', 'streak')
    return record?.key === 'streak' ? record.value : EMPTY_STREAK
  }

  return {
    appId,

    getProgress: (cardId) => db.get('progress', cardId),
    getAllProgress: () => db.getAll('progress'),

    async putProgress(progress) {
      await db.put('progress', progress)
    },

    async putManyProgress(list) {
      const tx = db.transaction('progress', 'readwrite')
      await Promise.all([...list.map((p) => tx.store.put(p)), tx.done])
    },

    async saveSession(log) {
      if (log.appId !== appId) throw new RangeError(`Session log for "${log.appId}" cannot be saved in "${appId}"`)
      const { summary } = log
      const day = toDayKey(summary.finishedAt)
      const tx = db.transaction(['sessions', 'activity', 'meta'], 'readwrite')
      const activity = tx.objectStore('activity')
      const meta = tx.objectStore('meta')
      const [prevActivity, streakRecord] = await Promise.all([activity.get(day), meta.get('streak')])
      const prevStreak = streakRecord?.key === 'streak' ? streakRecord.value : EMPTY_STREAK
      const base: DailyActivity = prevActivity ?? { day, sessions: 0, items: 0, correct: 0, durationMs: 0 }

      await Promise.all([
        tx.objectStore('sessions').put(log),
        activity.put({
          day,
          sessions: base.sessions + 1,
          items: base.items + summary.items,
          correct: base.correct + summary.correct,
          durationMs: base.durationMs + summary.durationMs,
        }),
        meta.put({ key: 'streak', value: advanceStreak(prevStreak, day) }),
        tx.done,
      ])
    },

    async listSessions(limit = 20) {
      const out: SessionLog[] = []
      let cursor = await db.transaction('sessions').store.index('byStartedAt').openCursor(null, 'prev')
      while (cursor && out.length < limit) {
        out.push(cursor.value)
        cursor = await cursor.continue()
      }
      return out
    },

    getActivity(fromDay, toDay) {
      if (fromDay === undefined && toDay === undefined) return db.getAll('activity')
      return db.getAll('activity', IDBKeyRange.bound(fromDay ?? '0000-00-00', toDay ?? '9999-12-31'))
    },

    getStreakState,

    async getStreak(today = toDayKey(Date.now())) {
      return readStreak(await getStreakState(), today)
    },

    async getPreferences() {
      const record = await db.get('meta', 'preferences')
      return record?.key === 'preferences' ? record.value : undefined
    },

    async setPreferences(preferences) {
      await db.put('meta', { key: 'preferences', value: preferences })
    },

    async clear() {
      const tx = db.transaction(['progress', 'sessions', 'activity', 'meta'], 'readwrite')
      await Promise.all([
        tx.objectStore('progress').clear(),
        tx.objectStore('sessions').clear(),
        tx.objectStore('activity').clear(),
        tx.objectStore('meta').clear(),
        tx.done,
      ])
    },

    close: () => db.close(),
  }
}

/** Deletes an app's whole database. Close open stores of that app first. */
export function deleteAppDatabase(appId: string): Promise<void> {
  return deleteDB(databaseName(appId))
}
