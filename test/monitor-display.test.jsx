import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MonitorDisplay } from '../src/App.jsx'

const players = [
  { id: 'player-1', nickname: 'Ada', inRound: true },
  { id: 'player-2', nickname: 'Lin', inRound: true },
]

function renderMonitor(state) {
  return renderToStaticMarkup(createElement(MonitorDisplay, {
    state: {
      roomName: 'Monitor room',
      players,
      ...state,
    },
  }))
}

describe('monitor player chips', () => {
  it('uses dark grey chips until the first Question is revealed', () => {
    const markup = renderMonitor({
      phase: 'revealing',
      currentQuestion: null,
      currentAnswer: null,
    })

    expect(markup).toMatch(/class="monitor-player-chip is-unrevealed"[^>]*aria-label="Ada, card not yet revealed"/)
    expect(markup).toMatch(/class="monitor-player-chip is-unrevealed"[^>]*aria-label="Lin, card not yet revealed"/)
    expect(markup).toContain('Waiting for the first player')
    expect(markup.indexOf('monitor-status')).toBeLessThan(markup.indexOf('monitor-reveal'))
    expect(markup.indexOf('monitor-reveal')).toBeLessThan(markup.indexOf('monitor-roster'))
    expect(markup).toContain('<span class="monitor-field-label">QUESTION</span><p></p>')
    expect(markup).toContain('<span class="monitor-field-label">ANSWER</span><p></p>')
  })

  it('marks the player asking the current Question pink', () => {
    const markup = renderMonitor({
      phase: 'revealing',
      currentQuestion: { playerId: 'player-1', playerNickname: 'Ada', text: 'What if it rained?' },
      currentAnswer: null,
    })

    expect(markup).toContain('Waiting for someone to answer Ada&#x27;s question.')
    expect(markup.indexOf('monitor-status')).toBeLessThan(markup.indexOf('monitor-reveal'))
    expect(markup.indexOf('monitor-reveal')).toBeLessThan(markup.indexOf('monitor-roster'))
    expect(markup).toMatch(/class="monitor-player-chip is-question"[^>]*aria-label="Ada, asking a question"/)
    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Lin, not taking a turn"/)
    expect(markup).toContain('What if it rained?')
    expect(markup).toContain('<span class="monitor-field-label">ANSWER</span><p></p>')
    expect(markup).not.toContain('Inactive')
    expect(markup).not.toContain('Active')
  })

  it('names the next Answer player in a host-style prompt when the turn is assigned', () => {
    const markup = renderMonitor({
      phase: 'revealing',
      currentQuestion: { playerId: 'player-1', playerNickname: 'Ada', text: 'What if it rained?' },
      currentAnswer: null,
      expectedAnswerPlayerId: 'player-2',
    })

    expect(markup).toContain('Lin, you&#x27;re up—let&#x27;s hear your answer to Ada&#x27;s question!')
  })

  it('shows the Question player pink and the Answer player green together', () => {
    const markup = renderMonitor({
      phase: 'revealing',
      currentQuestion: { playerId: 'player-1', playerNickname: 'Ada', text: 'What if it rained?' },
      currentAnswer: { playerId: 'player-2', playerNickname: 'Lin', text: 'Then it would be sunny.' },
    })

    expect(markup).toContain('Waiting on Lin to reveal their question.')
    expect(markup).toMatch(/class="monitor-player-chip is-question"[^>]*aria-label="Ada, asking a question"/)
    expect(markup).toMatch(/class="monitor-player-chip is-active"[^>]*aria-label="Lin, answering"/)
    expect(markup).toContain('<span class="monitor-field-label">ANSWER · Lin</span><p>Then it would be sunny.</p>')
  })

  it('clears the previous Answer when a new Question replaces the pair', () => {
    const markup = renderMonitor({
      phase: 'revealing',
      currentQuestion: { playerId: 'player-2', playerNickname: 'Lin', text: 'What if it snowed?' },
      currentAnswer: null,
      waitingForAnswer: 'Ada',
    })

    expect(markup).toContain('Waiting on Ada to reveal their answer.')
    expect(markup).toContain('What if it snowed?')
    expect(markup).not.toContain('Then it would be sunny.')
    expect(markup).toContain('<span class="monitor-field-label">ANSWER</span><p></p>')
    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Ada, not taking a turn"/)
    expect(markup).toMatch(/class="monitor-player-chip is-question"[^>]*aria-label="Lin, asking a question"/)
  })

  it('marks every player inactive in the lobby', () => {
    const markup = renderMonitor({
      phase: 'lobby',
    })

    expect(markup).toContain('Waiting for players to join')
    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Ada, not taking a turn"/)
    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Lin, not taking a turn"/)
  })

  it('shows the completed-round status and final Question/Answer pair', () => {
    const markup = renderMonitor({
      phase: 'completed',
      finalPair: {
        question: { playerNickname: 'Ada', text: 'What if it rained?' },
        answer: { playerNickname: 'Lin', text: 'Then it would be sunny.' },
      },
    })

    expect(markup).toContain('Great game... let&#x27;s play another round')
    expect(markup).toContain('What if it rained?')
    expect(markup).toContain('Then it would be sunny.')
  })

  it('uses separate chip states while players submit cards', () => {
    const markup = renderMonitor({
      phase: 'submitting',
      players: [
        { id: 'player-1', nickname: 'Ada', submitted: false },
        { id: 'player-2', nickname: 'Lin', submitted: true },
      ],
      allSubmitted: false,
      canShuffle: false,
    })

    expect(markup).toMatch(/class="monitor-player-chip is-submission-pending"[^>]*aria-label="Ada, waiting to submit"/)
    expect(markup).toMatch(/class="monitor-player-chip is-submitted"[^>]*aria-label="Lin, submitted"/)
    expect(markup).toContain('Still writing')
    expect(markup).toContain('Card submitted')
    expect(markup).toContain('Please write a What If question and answer.')
    expect(markup).not.toContain('Active')
    expect(markup).not.toContain('Inactive')
  })

  it('does not highlight a current turn outside the reveal phase', () => {
    const markup = renderMonitor({
      phase: 'paused',
      currentTurnPlayerId: 'player-2',
      currentQuestion: null,
    })

    expect(markup).toContain('Waiting for the game to resume')
    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Lin, not taking a turn"/)
  })
})
