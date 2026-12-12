import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RevealPairs, RevealPanel } from '../src/App.jsx'

describe('round review card attribution', () => {
  it('shows the player who read each field separately from the card author', () => {
    const markup = renderToStaticMarkup(createElement(RevealPairs, {
      reveals: [
        {
          type: 'question',
          playerId: 'player-1',
          nickname: 'Reader One',
          authorNickname: 'Question Writer',
          text: 'What if the moon melted?',
        },
        {
          type: 'answer',
          playerId: 'player-2',
          nickname: 'Reader Two',
          authorNickname: 'Answer Writer',
          text: 'Then we would need a bigger bucket.',
        },
      ],
    }))

    expect(markup).toContain('QUESTION · CARD PLAYED BY Reader One · WRITTEN BY Question Writer')
    expect(markup).toContain('NEXT ANSWER · CARD PLAYED BY Reader Two · WRITTEN BY Answer Writer')
    expect(markup).not.toContain('CARD BY')
  })

  it('shows separate player and author attribution in the live card and progress views', () => {
    const markup = renderToStaticMarkup(createElement(RevealPanel, {
      room: {
        phase: 'revealing',
        myPlayerId: 'player-2',
        players: [
          { id: 'player-1', nickname: 'Reader One' },
          { id: 'player-2', nickname: 'Reader Two' },
        ],
        inRound: true,
        myAnswer: {
          text: 'Then we would need a bigger bucket.',
          authorNickname: 'Answer Writer',
        },
        nextReveal: null,
        reveals: [
          {
            type: 'question',
            playerId: 'player-1',
            nickname: 'Reader One',
            authorNickname: 'Question Writer',
            text: 'What if the moon melted?',
          },
        ],
        canGo: false,
        canAnswer: false,
        canQuestion: false,
      },
      onReveal: () => {},
    }))

    expect(markup).toContain('ANSWER · CARD PLAYED BY Reader Two · WRITTEN BY Answer Writer')
    expect(markup).toContain('QUESTION · CARD PLAYED BY Reader One · WRITTEN BY Question Writer')
  })
})
