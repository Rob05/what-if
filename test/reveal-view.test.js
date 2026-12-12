import { describe, expect, it } from 'vitest'
import { getCompletedFinalAnswer, getRevealCardField } from '../src/reveal-view.js'

const room = {
  phase: 'revealing',
  myAnswer: null,
  nextReveal: null,
  reveals: [],
}

describe('reveal card view', () => {
  it('shows the answer only when the server includes the current player’s private answer', () => {
    expect(getRevealCardField({
      ...room,
      myAnswer: {
        text: 'Then the moon would ask for a bite.',
        authorNickname: 'Card author',
      },
    })).toEqual({
      type: 'answer',
      text: 'Then the moon would ask for a bite.',
      authorNickname: 'Card author',
    })
  })

  describe('completed round view', () => {
    const finalAnswer = {
      type: 'answer',
      text: 'Then the moon would ask for a bite.',
      authorNickname: 'Card author',
    }

    it('shows the final answer to the starter after the round completes', () => {
      expect(getCompletedFinalAnswer({
        phase: 'completed',
        myPlayerId: 'starter',
        starterId: 'starter',
        reveals: [{ type: 'question' }, finalAnswer],
      })).toEqual(finalAnswer)
    })

    it('does not show the final answer to other players or before completion', () => {
      const room = {
        phase: 'completed',
        myPlayerId: 'other-player',
        starterId: 'starter',
        reveals: [{ type: 'question' }, finalAnswer],
      }

      expect(getCompletedFinalAnswer(room)).toBeNull()
      expect(getCompletedFinalAnswer({
        ...room,
        phase: 'revealing',
        myPlayerId: 'starter',
      })).toBeNull()
    })
  })

  it('does not expose an answer to another player or outside the reveal phase', () => {
    expect(getRevealCardField(room)).toBeNull()
    expect(getRevealCardField({
      ...room,
      phase: 'completed',
      myAnswer: { text: 'A private answer', authorNickname: 'Card author' },
    })).toBeNull()
  })
})
