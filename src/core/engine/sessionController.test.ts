import { describe, expect, it } from 'vitest'
import type { CardProgress, DrillItem, SessionLog, StaticDrillSource } from '../types'
import { createSessionController, type SessionPersistence } from './sessionController'
import type { SessionDeps } from './sessionEngine'

interface QA extends DrillItem {
  answer: string
}

const source: StaticDrillSource<QA> = {
  kind: 'static',
  topics: [{ id: 't', label: 'T', tiers: [1] }],
  getItems: () => [
    { id: 'a', topic: 't', tier: 1, answer: '1' },
    { id: 'b', topic: 't', tier: 1, answer: '2' },
  ],
}

const deps: SessionDeps<QA, string> = {
  appId: 'test',
  source,
  validator: {
    validate: (item, answer) =>
      answer === item.answer ? { status: 'correct', accuracy: 1 } : { status: 'incorrect', accuracy: 0 },
  },
  modes: { adaptive: { newPerSession: 10, reviewLimit: 10 }, practice: { itemCount: 2 } },
}

function memoryPersistence() {
  const progress = new Map<string, CardProgress>()
  const logs: SessionLog[] = []
  const writes: string[] = []
  const persistence: SessionPersistence = {
    getAllProgress: async () => [...progress.values()],
    putProgress: async (p) => {
      writes.push(`progress:${p.cardId}`)
      progress.set(p.cardId, p)
    },
    saveSession: async (log) => {
      writes.push('session')
      logs.push(log)
    },
  }
  return { persistence, progress, logs, writes }
}

describe('session controller', () => {
  it('persists progress in order and saves the log once', async () => {
    const mem = memoryPersistence()
    let now = Date.UTC(2026, 0, 1)
    const controller = createSessionController({ deps, persistence: mem.persistence, clock: () => now, randomSeed: () => 1 })
    let notifications = 0
    controller.subscribe(() => notifications++)

    await controller.start({ mode: 'adaptive' })
    expect(controller.getSnapshot().status).toBe('active')

    for (let i = 0; i < 2; i++) {
      now += 1_000
      controller.submit(controller.getSnapshot().session!.current!.item.answer)
      controller.next()
    }
    controller.abort() // no-op once finished
    await controller.flush()

    const snap = controller.getSnapshot()
    expect(snap.status).toBe('finished')
    expect(snap.summary).toMatchObject({ items: 2, correct: 2, endReason: 'completed' })
    expect(mem.writes).toEqual(['progress:a', 'progress:b', 'session'])
    expect(mem.logs).toHaveLength(1)
    expect(notifications).toBeGreaterThan(0)

    // The next adaptive session sees the stored progress: nothing is due, nothing is new.
    await controller.start({ mode: 'adaptive' })
    expect(controller.getSnapshot()).toMatchObject({ status: 'finished', summary: { items: 0 } })
  })

  it('reports start errors and keeps going after a failed write', async () => {
    const mem = memoryPersistence()
    const controller = createSessionController({
      deps,
      persistence: { ...mem.persistence, putProgress: async () => Promise.reject(new Error('disk full')) },
    })
    await controller.start({ mode: 'blitz' })
    expect(controller.getSnapshot().status).toBe('error')

    await controller.start({ mode: 'practice' })
    controller.submit('wrong')
    await controller.flush()
    expect(controller.getSnapshot()).toMatchObject({ status: 'active', error: new Error('disk full') })
    expect(controller.getSnapshot().session?.phase).toBe('feedback')
  })
})
