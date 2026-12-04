import type { AnswerValidator } from '../../core/types'
import type { DemoCard } from './data/demoDeck'
import { RATING_ACCURACY, type Rating } from './ratings'

/** Flashcards are self-rated: "Again" is a miss, the other ratings are passes with graded accuracy. */
export const lingoBlitzValidator: AnswerValidator<DemoCard, Rating> = {
  validate(card, rating) {
    if (rating === 'again') return { status: 'incorrect', accuracy: 0, correction: card.meaning }
    return { status: 'correct', accuracy: RATING_ACCURACY[rating] }
  },
}
