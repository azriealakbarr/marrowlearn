/** Self-rated recall, the LingoBlitz answer type. */
export type Rating = 'again' | 'hard' | 'good' | 'easy'

export const RATINGS: readonly { id: Rating; label: string; interval: string; className: string }[] = [
  { id: 'again', label: 'Again', interval: '<1m', className: 'bg-rose-500/15 text-rose-300 active:bg-rose-500/30' },
  { id: 'hard', label: 'Hard', interval: '6m', className: 'bg-amber-500/15 text-amber-300 active:bg-amber-500/30' },
  { id: 'good', label: 'Good', interval: '1h', className: 'bg-emerald-500/15 text-emerald-300 active:bg-emerald-500/30' },
  { id: 'easy', label: 'Easy', interval: '4h', className: 'bg-sky-500/15 text-sky-300 active:bg-sky-500/30' },
]

/** Accuracy reported to the SM-2+ scheduler; chosen so a fast answer lands on the matching grade. */
export const RATING_ACCURACY: Readonly<Record<Rating, number>> = { again: 0, hard: 0.65, good: 0.85, easy: 1 }
