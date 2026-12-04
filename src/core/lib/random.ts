/** Pure, seedable PRNG (mulberry32). The state is a uint32 carried by the caller. */
export interface RandomStep {
  /** Uniform float in [0, 1). */
  value: number
  next: number
}

export function nextRandom(state: number): RandomStep {
  const next = (state + 0x6d2b79f5) >>> 0
  let t = next
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, next }
}

/** Uniform uint32 plus the next state. */
export function nextUint32(state: number): { value: number; next: number } {
  const step = nextRandom(state)
  return { value: Math.floor(step.value * 4294967296) >>> 0, next: step.next }
}

/** Fisher–Yates shuffle; returns a new array and the next PRNG state. */
export function shuffle<T>(items: readonly T[], state: number): { items: T[]; next: number } {
  const out = items.slice()
  let rng = state
  for (let i = out.length - 1; i > 0; i--) {
    const step = nextRandom(rng)
    rng = step.next
    const j = Math.floor(step.value * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return { items: out, next: rng }
}
