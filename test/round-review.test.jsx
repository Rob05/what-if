import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RevealPairs, RevealPanel, SubmissionPanel } from '../src/App.jsx'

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

  it('shows the opening Question action only to the first player in configured order', () => {
    const room = {
      phase: 'revealing',
      players: [
        { id: 'player-1', nickname: 'First Player', inRound: true },
        { id: 'player-2', nickname: 'Next Player', inRound: true },
      ],
      playOrder: ['player-1', 'player-2'],
      roundUsesConfiguredOrder: true,
      starterId: null,
      nextReveal: null,
      reveals: [],
      inRound: true,
      canAnswer: false,
      canQuestion: false,
    }
    const firstPlayerMarkup = renderToStaticMarkup(createElement(RevealPanel, {
      room: { ...room, myPlayerId: 'player-1', canGo: true },
      onReveal: () => {},
    }))
    const waitingPlayerMarkup = renderToStaticMarkup(createElement(RevealPanel, {
      room: { ...room, myPlayerId: 'player-2', canGo: false },
      onReveal: () => {},
    }))
    const claimAnytimeMarkup = renderToStaticMarkup(createElement(RevealPanel, {
      room: {
        ...room,
        myPlayerId: 'player-1',
        roundUsesConfiguredOrder: false,
        canGo: true,
      },
      onReveal: () => {},
    }))

    expect(firstPlayerMarkup).toContain('Your turn to reveal the opening Question.')
    expect(firstPlayerMarkup).toContain('>Reveal Question</button>')
    expect(waitingPlayerMarkup).toContain('First Player is up first—let&#x27;s hear the opening question!')
    expect(waitingPlayerMarkup).toContain('Waiting for First Player to reveal the first Question.')
    expect(waitingPlayerMarkup).not.toContain('>Reveal Question</button>')
    expect(claimAnytimeMarkup).toContain('Who&#x27;s ready to kick things off with the first question?')
    expect(claimAnytimeMarkup).not.toContain('Who wants to go first?')
  })

  it('shows Answer and Question actions only to the current scheduled player', () => {
    const room = {
      phase: 'revealing',
      players: [
        { id: 'player-1', nickname: 'First Player', inRound: true },
        { id: 'player-2', nickname: 'Next Player', inRound: true },
      ],
      playOrder: ['player-1', 'player-2'],
      roundUsesConfiguredOrder: true,
      starterId: 'player-1',
      inRound: true,
      reveals: [{
        type: 'question',
        playerId: 'player-1',
        nickname: 'First Player',
        text: 'What if it snowed?',
      }],
      myAnswer: null,
      canGo: false,
      canQuestion: false,
    }
    const waitingMarkup = renderToStaticMarkup(createElement(RevealPanel, {
      room: {
        ...room,
        myPlayerId: 'player-1',
        nextReveal: null,
        expectedAnswerPlayerId: 'player-2',
        canAnswer: false,
      },
      onReveal: () => {},
    }))
    const answerMarkup = renderToStaticMarkup(createElement(RevealPanel, {
      room: {
        ...room,
        myPlayerId: 'player-2',
        nextReveal: null,
        expectedAnswerPlayerId: 'player-2',
        canAnswer: true,
      },
      onReveal: () => {},
    }))
    const waitingForQuestionMarkup = renderToStaticMarkup(createElement(RevealPanel, {
      room: {
        ...room,
        myPlayerId: 'player-1',
        nextReveal: { playerId: 'player-2', type: 'question' },
        expectedAnswerPlayerId: null,
        canAnswer: false,
      },
      onReveal: () => {},
    }))
    const questionMarkup = renderToStaticMarkup(createElement(RevealPanel, {
      room: {
        ...room,
        myPlayerId: 'player-2',
        nextReveal: { playerId: 'player-2', type: 'question' },
        expectedAnswerPlayerId: null,
        myAnswer: { text: 'Then the sun would shine.' },
        canAnswer: false,
        canQuestion: true,
      },
      onReveal: () => {},
    }))
    const finalAnswerMarkup = renderToStaticMarkup(createElement(RevealPanel, {
      room: {
        ...room,
        myPlayerId: 'player-1',
        nextReveal: { playerId: 'player-1', type: 'answer' },
        expectedAnswerPlayerId: null,
        myAnswer: { text: 'Then the sun would shine.' },
        canAnswer: true,
      },
      onReveal: () => {},
    }))
    const finalAnswerWaitingMarkup = renderToStaticMarkup(createElement(RevealPanel, {
      room: {
        ...room,
        myPlayerId: 'player-2',
        nextReveal: { playerId: 'player-1', type: 'answer' },
        expectedAnswerPlayerId: null,
        canAnswer: false,
      },
      onReveal: () => {},
    }))

    expect(waitingMarkup).toContain('Waiting for Next Player to reveal the Answer.')
    expect(waitingMarkup).not.toContain('>Reveal Answer</button>')
    expect(answerMarkup).toContain('Your turn to reveal the Answer.')
    expect(answerMarkup).toContain('Your assigned-card Answer stays private until you reveal it.')
    expect(answerMarkup).toContain('>Reveal Answer</button>')
    expect(waitingForQuestionMarkup).toContain('Next Player has the answer—let&#x27;s hear their question!')
    expect(waitingForQuestionMarkup).toContain('Next Player is reading an Answer privately.')
    expect(waitingForQuestionMarkup).toContain('Waiting for Next Player to reveal their Question…')
    expect(questionMarkup).toContain('Your turn to reveal your Question.')
    expect(questionMarkup).toContain('>Reveal Question</button>')
    expect(finalAnswerMarkup).toContain('Your turn to reveal the final Answer.')
    expect(finalAnswerWaitingMarkup).toContain('First Player is up for the final answer—let&#x27;s hear it!')

    const claimAnytimeMarkup = renderToStaticMarkup(createElement(RevealPanel, {
      room: {
        ...room,
        myPlayerId: 'player-2',
        roundUsesConfiguredOrder: false,
        nextReveal: null,
        expectedAnswerPlayerId: null,
        canAnswer: true,
      },
      onReveal: () => {},
    }))
    expect(claimAnytimeMarkup).toContain('Ready to reveal an Answer? You can claim the turn.')
  })
})

describe('creator-controlled Shuffle', () => {
  it('shows Shuffle only to the current room host, including before they submit', () => {
    const room = {
      inRound: true,
      allSubmitted: true,
      canShuffle: true,
      canManagePlayOrder: true,
      orderControllerId: 'creator',
      players: [
        { id: 'creator', nickname: 'Creator', submitted: true },
        { id: 'guest', nickname: 'Guest Player', submitted: true },
      ],
    }
    const creatorMarkup = renderToStaticMarkup(createElement(SubmissionPanel, {
      room,
      me: { submitted: true },
      onSubmit: () => {},
      onShuffle: () => {},
    }))
    const guestMarkup = renderToStaticMarkup(createElement(SubmissionPanel, {
      room: { ...room, canManagePlayOrder: false },
      me: { submitted: true },
      onSubmit: () => {},
      onShuffle: () => {},
    }))
    const hostBeforeSubmittingMarkup = renderToStaticMarkup(createElement(SubmissionPanel, {
      room: {
        ...room,
        allSubmitted: false,
        players: [
          { id: 'creator', nickname: 'Creator', submitted: false },
          { id: 'guest', nickname: 'Guest Player', submitted: true },
        ],
      },
      me: { submitted: false },
      onSubmit: () => {},
      onShuffle: () => {},
    }))

    expect(creatorMarkup).toContain('>Shuffle cards</button>')
    expect(guestMarkup).not.toContain('>Shuffle cards</button>')
    expect(guestMarkup).toContain('Waiting for Creator to shuffle the cards.')
    expect(hostBeforeSubmittingMarkup).toContain('>Shuffle cards</button>')
    expect(hostBeforeSubmittingMarkup).toContain('>Submit card</button>')
  })
})
