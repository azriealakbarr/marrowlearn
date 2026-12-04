import { describe, expect, it } from 'vitest'
import { MINUTE_MS } from '../scheduler/sm2Plus'
import type { AnswerValidator, DrillItem, HintProvider, ProceduralDrillSource, StaticDrillSource } from '../types'
import {
  abortSession,
  nextItem,
  revealHint,
  selectRendererState,
  SessionError,
  startSession,
  submitAnswer,
  summarizeSession,
  tick,
  type SessionDeps,
  type SessionState,
} from './sessionEngine'

interface QA extends DrillItem {
  answer: string
}

const NOW = Date.UTC(2026, 0, 1)
const ITEMS: QA[] = [
  { id: 'q1', topic: 'add', tier: 1, answer: '2' },
  { id: 'q2', topic: 'add', tier: 2, answer: '4' },
  { id: 'q3', topic: 'mul', tier: 1, answer: '6' },
]

const source: StaticDrillSource<QA> = {
  kind: 'static',
  topics: [
    { id: 'add', label: 'Addition', tiers: [1, 2] },
    { id: 'mul', label: 'Multiplication', tiers: [1] },
  ],
  getItems: () => ITEMS,
}

/** Digits only; anything else is malformed. */
const validator: AnswerValidator<QA, string> = {
  validate(item, answer) {
    if (!/^\d+$/.test(answer)) return { status: 'invalid', accuracy: 0, feedback: 'Digits only' }
    return answer === item.answer
      ? { status: 'correct', accuracy: 1 }
      : { status: 'incorrect', accuracy: 0, correction: item.answer }
  },
}

const hints: HintProvider<QA> = {
  getHints: () => [
    { text: 'Pattern', unlockAfterAttempts: 0 },
    { text: 'Steps', unlockAfterAttempts: 1 },
  ],
}

const deps: SessionDeps<QA, string> = {
  appId: 'test',
  source,
  validator,
  hints,
  modes: {
    adaptive: { newPerSession: 3, reviewLimit: 10 },
    practice: { itemCount: 5, maxAttempts: 2 },
    blitz: { durationsSec: [60] },
  },
}

const start = (request: Parameters<typeof startSession>[1], seed = 42, now = NOW) =>
  startSession(deps, request, { now, seed, progress: {} })

const answerCurrent = (s: SessionState<QA>, now: number) => submitAnswer(s, deps, s.current!.item.answer, now)

describe('session engine', () => {
  it('refuses modes the plugin did not enable', () => {
    expect(() => startSession({ ...deps, modes: {} }, { mode: 'blitz' }, { now: NOW, seed: 1, progress: {} })).toThrow(
      SessionError,
    )
  })

  it('runs an adaptive session to the summary and updates the schedule', () => {
    let s = start({ mode: 'adaptive' })
    expect(s.phase).toBe('answering')
    expect(s.current?.item.id).toBe('q1')

    let t = NOW
    while (s.phase !== 'summary') {
      t += 2_000
      const out = answerCurrent(s, t)
      expect(out.resolved?.correct).toBe(true)
      s = nextItem(out.state, deps, t)
    }
    // Fast (2 s), unhinted, first-try answers score q = 5 ("easy"), which graduates new cards at once.
    expect(Object.values(s.progress).every((p) => p.state === 'review')).toBe(true)
    const summary = summarizeSession(s)
    expect(summary).toMatchObject({ mode: 'adaptive', endReason: 'completed', items: 3, correct: 3, newCards: 3 })
    expect(summary.bestCombo).toBe(3)
  })

  it('does not consume attempts on invalid input, retries, then resolves as incorrect', () => {
    let s = start({ mode: 'practice' })
    const invalid = submitAnswer(s, deps, 'abc', NOW + 100)
    expect(invalid.state.current?.attempts).toBe(0)
    expect(invalid.state.current?.lastResult?.status).toBe('invalid')

    const wrong1 = submitAnswer(invalid.state, deps, '999', NOW + 200)
    expect(wrong1.resolved).toBeNull()
    expect(wrong1.state.phase).toBe('answering')
    expect(wrong1.state.current?.attempts).toBe(1)

    const wrong2 = submitAnswer(wrong1.state, deps, '998', NOW + 300)
    expect(wrong2.resolved).toMatchObject({ correct: false, attempts: 2, grade: 'again', points: 0 })
    expect(wrong2.state.phase).toBe('feedback')
    s = wrong2.state
    expect(s.combo).toBe(0)
  })

  it('gates hints by attempts and records hints used', () => {
    let s = start({ mode: 'practice' })
    s = revealHint(s)
    expect(s.current?.hintsRevealed).toBe(1)
    expect(revealHint(s)).toBe(s) // "Steps" needs one attempt
    expect(selectRendererState(s)?.hints.canReveal).toBe(false)

    s = submitAnswer(s, deps, '999', NOW + 100).state
    s = revealHint(s)
    expect(s.current?.hintsRevealed).toBe(2)

    const out = answerCurrent(s, NOW + 200)
    expect(out.resolved?.hintsUsed).toBe(2)
    expect(selectRendererState(out.state)?.hints.revealed).toHaveLength(2)
  })

  it('practice: fixed length, deterministic by seed, stats only for cards that are not due', () => {
    const order = (seed: number) => {
      let s = start({ mode: 'practice' }, seed)
      const ids: string[] = []
      while (s.phase !== 'summary') {
        ids.push(s.current!.item.id)
        s = nextItem(answerCurrent(s, NOW + 1_000).state, deps, NOW + 1_000)
      }
      return { ids, s }
    }
    const a = order(7)
    expect(a.ids).toHaveLength(5)
    expect(order(7).ids).toEqual(a.ids)
    expect(Object.values(a.s.progress).every((p) => p.state === 'new' && p.stats.answers > 0)).toBe(true)

    const filtered = start({ mode: 'practice', filter: { topics: ['mul'] }, itemCount: 2 })
    expect(filtered.current?.item.id).toBe('q3')
  })

  it('blitz: serves items until the deadline, then ends with time-up', () => {
    let s = start({ mode: 'blitz' })
    expect(s.endsAt).toBe(NOW + 60_000)
    let t = NOW
    for (let i = 0; i < 7; i++) {
      t += 1_000
      s = nextItem(answerCurrent(s, t).state, deps, t)
    }
    expect(s.phase).toBe('answering') // pool of 3 was refilled
    expect(s.score).toBeGreaterThan(70) // combo multiplier applied
    expect(selectRendererState(s)?.session.planned).toBeNull()

    expect(tick(s, NOW + 30_000).phase).toBe('answering')
    const late = submitAnswer(s, deps, s.current!.item.answer, NOW + 61_000)
    expect(late.resolved).toBeNull()
    expect(late.state.endReason).toBe('time-up')
    expect(tick(s, NOW + 60_000).endReason).toBe('time-up')
  })

  it('adaptive: re-inserts a failed card later in the same session', () => {
    let s = start({ mode: 'adaptive' })
    const out = submitAnswer(s, deps, '999', NOW + 1_000)
    expect(out.progress?.state).toBe('learning')
    expect(out.progress!.dueAt - (NOW + 1_000)).toBe(MINUTE_MS)
    s = out.state
    expect(s.queue.map((e) => e.cardId)).toEqual(['q2', 'q3', 'q1'])
    expect(s.repeats).toEqual({ q1: 1 })
  })

  it('works with procedural sources (skill-node cards, seeded items)', () => {
    const procedural: ProceduralDrillSource<QA> = {
      kind: 'procedural',
      topics: [{ id: 'add', label: 'Addition', tiers: [1] }],
      generate: ({ topic, tier, seed }) => ({ id: `${topic}-${seed}`, topic, tier, answer: String(seed % 10) }),
    }
    const pdeps: SessionDeps<QA, string> = { ...deps, source: procedural }
    const s1 = startSession(pdeps, { mode: 'practice', itemCount: 3 }, { now: NOW, seed: 5, progress: {} })
    const s2 = startSession(pdeps, { mode: 'practice', itemCount: 3 }, { now: NOW, seed: 5, progress: {} })
    expect(s1.current?.entry.cardId).toBe('add:t1')
    expect(s1.current?.item).toEqual(s2.current?.item)
    expect(s1.queue.map((e) => e.seed)).toEqual(s2.queue.map((e) => e.seed))
  })

  it('aborts and summarizes', () => {
    const s = abortSession(start({ mode: 'practice' }), NOW + 5_000)
    expect(s.phase).toBe('summary')
    expect(summarizeSession(s)).toMatchObject({ endReason: 'aborted', items: 0, durationMs: 5_000, accuracy: 0 })
  })
})
