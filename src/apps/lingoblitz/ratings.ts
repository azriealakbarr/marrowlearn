/** Self-rated recall, the LingoBlitz answer type. */
export type Rating = 'again' | 'hard' | 'good' | 'easy'

export const RATINGS: readonly { id: Rating; label: string; interval: string; className: string }[] = [
  { id: 'again', label: 'Again', interval: '<1m', className: 'border-lb-coral bg-lb-surface-2 text-lb-coral active:bg-lb-coral/15' },
  { id: 'hard', label: 'Hard', interval: '6m', className: 'border-lb-yellow/60 bg-lb-surface-2 text-lb-yellow active:bg-lb-yellow/15' },
  { id: 'good', label: 'Good', interval: '1h', className: 'border-lb-emerald bg-lb-emerald text-lb-ink active:brightness-90' },
  { id: 'easy', label: 'Easy', interval: '4h', className: 'border-lb-cyan/60 bg-lb-surface-2 text-lb-cyan active:bg-lb-cyan/15' },
]

/** Accuracy reported to the SM-2+ scheduler; chosen so a fast answer lands on the matching grade. */
export const RATING_ACCURACY: Readonly<Record<Rating, number>> = { again: 0, hard: 0.65, good: 0.85, easy: 1 }
