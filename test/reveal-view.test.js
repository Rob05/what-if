import { describe, expect, it } from 'vitest'
import { getRevealCardField } from '../src/reveal-view.js'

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

  it('does not expose an answer to another player or outside the reveal phase', () => {
    expect(getRevealCardField(room)).toBeNull()
    expect(getRevealCardField({
      ...room,
      phase: 'completed',
      myAnswer: { text: 'A private answer', authorNickname: 'Card author' },
    })).toBeNull()
  })
})
