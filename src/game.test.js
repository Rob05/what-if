import { describe, expect, it } from 'vitest'
import {
  addPlayer,
  beginNextRound,
  canPlayerAnswer,
  canSkipDisconnectedPlayer,
  canShuffle,
  closeRoom,
  createRoom,
  distributeCards,
  endGame,
  everyoneSubmitted,
  normalizeNickname,
  normalizeRoomName,
  pauseRound,
  pairRevealsBySequence,
  removePlayer,
  removeExpiredDisconnectedPlayer,
  removeExpiredDisconnectedPlayerFromRound,
  restoreRemovedPlayer,
  reveal,
  resumeRound,
  setPlayOrder,
  setUseConfiguredOrder,
  skipDisconnectedPlayer,
  startRound,
  submitCard,
  SHUFFLE_FALLBACK_MS,
} from './game.js'

function createPlayers(count) {
  const room = createRoom('test-room')
  const players = Array.from({ length: count }, (_, index) => ({
    id: `player-${index + 1}`,
    nickname: `Player ${index + 1}`,
    token: `token-${index + 1}`,
  }))

  for (const player of players) {
    addPlayer(room, player)
    const roomPlayer = room.players.find((item) => item.id === player.id)
    roomPlayer.connected = true
    roomPlayer.disconnectedAt = null
  }
  return { room, players }
}

function submitForEveryone(room, players) {
  for (const player of players) {
    submitCard(
      room,
      player.id,
      `What if player ${player.id} could fly?`,
      `Player ${player.id} would open a bakery.`,
    )
  }
}

function completeTwoPlayerRound(room, players) {
  startRound(room)
  submitForEveryone(room, players)
  distributeCards(room, () => 0.4)
  reveal(room, players[0].id, 'go')
  reveal(room, players[1].id, 'answer')
  reveal(room, players[1].id, 'question')
  reveal(room, players[0].id, 'answer')
}

describe('room setup', () => {
  it('requires room names and nicknames between 4 and 39 characters after trimming', () => {
    expect(normalizeRoomName('  Room  ')).toBe('Room')
    expect(normalizeNickname('  Guest  ')).toBe('Guest')
    expect(normalizeRoomName('r'.repeat(39))).toBe('r'.repeat(39))
    expect(normalizeNickname('n'.repeat(39))).toBe('n'.repeat(39))
    expect(() => normalizeRoomName('abc')).toThrow('Room names must be between 4 and 39 characters.')
    expect(() => normalizeRoomName('r'.repeat(40))).toThrow('Room names must be between 4 and 39 characters.')
    expect(() => normalizeNickname('abc')).toThrow('Nicknames must be between 4 and 39 characters.')
    expect(() => normalizeNickname('n'.repeat(40))).toThrow('Nicknames must be between 4 and 39 characters.')
  })

  it('requires at least two active players to start', () => {
    const room = createRoom('test-room')
    addPlayer(room, { id: 'one', nickname: 'Player One', token: 'token' })
    room.players[0].connected = true

    expect(() => startRound(room)).toThrow('At least 2 active players are required to start a round.')
  })

  it('starts card collection without readiness confirmations', () => {
    const { room } = createPlayers(2)
    startRound(room)

    expect(room.phase).toBe('submitting')
    expect(room.roundNumber).toBe(1)
  })

  it('uses the configured order for the starter and successive Answer turns', () => {
    const { room, players } = createPlayers(3)
    const playOrder = [players[1].id, players[0].id, players[2].id]
    setPlayOrder(room, playOrder)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)

    expect(room.roundPlayerIds).toEqual(playOrder)
    expect(() => setPlayOrder(room, [...playOrder].reverse()))
      .toThrow('Play order can only be changed before cards are shuffled.')
    expect(() => reveal(room, players[0].id, 'go')).toThrow('It is not your turn to start the round.')
    reveal(room, players[1].id, 'go')
    expect(canPlayerAnswer(room, players[2].id)).toBe(false)
    expect(canPlayerAnswer(room, players[0].id)).toBe(true)
    expect(() => reveal(room, players[2].id, 'answer')).toThrow(
      'Wait until the other available players have answered.',
    )

    reveal(room, players[0].id, 'answer')
    reveal(room, players[0].id, 'question')
    expect(canPlayerAnswer(room, players[2].id)).toBe(true)
  })

  it('keeps claim-anytime turns available when configured order is disabled', () => {
    const { room, players } = createPlayers(3)
    setPlayOrder(room, [players[2].id, players[0].id, players[1].id])
    setUseConfiguredOrder(room, false)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)

    expect(room.roundUsesConfiguredOrder).toBe(false)
    expect(() => reveal(room, players[0].id, 'go')).not.toThrow()
    expect(canPlayerAnswer(room, players[2].id)).toBe(true)
  })

  it('waits at a disconnected scheduled turn until that player is removed', () => {
    const { room, players } = createPlayers(3)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)
    reveal(room, players[0].id, 'go')
    room.players[1].connected = false
    room.players[1].disconnectedAt = 1_000

    expect(canPlayerAnswer(room, players[1].id)).toBe(true)
    expect(canPlayerAnswer(room, players[2].id)).toBe(false)
    expect(canSkipDisconnectedPlayer(room, players[1].id, 32_000)).toBe(false)
    expect(() => skipDisconnectedPlayer(room, players[1].id, 32_000))
      .toThrow('Wait for the scheduled player to reconnect or remove them from the round.')

    removeExpiredDisconnectedPlayerFromRound(room, players[1].id, 32_000)
    expect(canPlayerAnswer(room, players[2].id)).toBe(true)
  })

  it('allows players to join submissions until cards are shuffled', () => {
    const { room, players } = createPlayers(2)
    startRound(room)
    submitCard(room, players[0].id, 'What if clouds were green?', 'Then grass would be blue.')
    addPlayer(room, { id: 'late-player', nickname: 'Late Player', token: 'late-token' })

    expect(everyoneSubmitted(room)).toBe(false)
    expect(() => distributeCards(room)).toThrow('Wait until every active player has submitted a card.')

    submitCard(room, players[1].id, 'What if trees could sing?', 'Then birds would be quiet.')
    submitCard(room, 'late-player', 'What if the moon was closer?', 'Then tides would be taller.')
    expect(everyoneSubmitted(room)).toBe(true)
    expect(canShuffle(room)).toBe(true)
    distributeCards(room, () => 0.4)

    expect(() => addPlayer(room, {
      id: 'after-shuffle',
      nickname: 'After Shuffle',
      token: 'after-token',
    })).toThrow('You can only join between rounds or before cards are shuffled.')
  })

  it('allows a timed shuffle with submitted players and restores excluded players next round', () => {
    const { room, players } = createPlayers(3)
    startRound(room)
    room.submittingStartedAt = 10_000
    submitCard(room, players[0].id, 'What if clouds were green?', 'Then grass would be blue.')
    submitCard(room, players[1].id, 'What if trees could sing?', 'Then birds would be quiet.')

    expect(canShuffle(room, 10_000 + SHUFFLE_FALLBACK_MS - 1)).toBe(false)
    expect(canShuffle(room, 10_000 + SHUFFLE_FALLBACK_MS)).toBe(true)

    distributeCards(room, () => 0.4, 10_000 + SHUFFLE_FALLBACK_MS)
    expect(room.roundPlayerIds).toEqual(players.slice(0, 2).map((player) => player.id))
    expect(room.players.every((player) => !player.removed)).toBe(true)
    expect(() => reveal(room, players[2].id, 'go')).toThrow('You are not taking part in this round.')

    reveal(room, players[0].id, 'go')
    reveal(room, players[1].id, 'answer')
    reveal(room, players[1].id, 'question')
    reveal(room, players[0].id, 'answer')
    beginNextRound(room)
    expect(room.roundPlayerIds).toEqual(players.map((player) => player.id))
  })

  it('does not allow a timed shuffle until at least two cards have been submitted', () => {
    const { room, players } = createPlayers(3)
    startRound(room)
    room.submittingStartedAt = 10_000
    submitCard(room, players[0].id, 'What if clouds were green?', 'Then grass would be blue.')

    expect(canShuffle(room, 10_000 + SHUFFLE_FALLBACK_MS)).toBe(false)
  })

  it('includes a late submitter who submits before a timed shuffle is pressed', () => {
    const { room, players } = createPlayers(3)
    startRound(room)
    room.submittingStartedAt = 10_000
    submitCard(room, players[0].id, 'What if clouds were green?', 'Then grass would be blue.')
    submitCard(room, players[1].id, 'What if trees could sing?', 'Then birds would be quiet.')
    const shuffleTime = 10_000 + SHUFFLE_FALLBACK_MS

    expect(canShuffle(room, shuffleTime)).toBe(true)
    submitCard(room, players[2].id, 'What if the moon was closer?', 'Then tides would be taller.')
    expect(everyoneSubmitted(room)).toBe(true)
    distributeCards(room, () => 0.4, shuffleTime)
    expect(room.roundPlayerIds).toEqual(players.map((player) => player.id))
  })

  it('requires each question to begin with What if', () => {
    const { room, players } = createPlayers(2)
    startRound(room)

    expect(() => submitCard(room, players[0].id, 'Why is the sky blue?', 'Because of clouds.'))
      .toThrow('Your question must begin with “What if”.')
  })
})

describe('card distribution and reveal sequence', () => {
  it('assigns every card to a different player without self-assignment', () => {
    const { room, players } = createPlayers(4)
    startRound(room)
    submitForEveryone(room, players)
    expect(everyoneSubmitted(room)).toBe(true)

    distributeCards(room, () => 0.4)

    for (const player of players) {
      const card = room.cards.find((item) => item.id === room.assignments[player.id])
      expect(card.authorId).not.toBe(player.id)
    }
    expect(new Set(Object.values(room.assignments)).size).toBe(players.length)
  })

  it('prevents self-assignment across different room sizes and shuffle outcomes', () => {
    for (const playerCount of [2, 3, 4, 5, 6]) {
      for (const randomValue of [0, 0.4, 0.99, 1]) {
        const { room, players } = createPlayers(playerCount)
        startRound(room)
        submitForEveryone(room, players)
        distributeCards(room, () => randomValue)

        for (const player of players) {
          const card = room.cards.find((item) => item.id === room.assignments[player.id])
          expect(card.authorId).not.toBe(player.id)
        }
        expect(new Set(Object.values(room.assignments)).size).toBe(playerCount)
      }
    }
  })

  it('keeps player identities stable while author names follow their randomly assigned cards', () => {
    const { room, players } = createPlayers(3)
    const playerIdentities = room.players.map(({ id, nickname }) => ({ id, nickname }))
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)

    expect(room.reveals).toEqual([])
    for (const player of players) {
      const card = room.cards.find((item) => item.id === room.assignments[player.id])
      expect(card.authorNickname).toBe(players.find((author) => author.id === card.authorId).nickname)
    }

    const reader = players[0]
    const assignedCard = room.cards.find((card) => card.id === room.assignments[reader.id])
    reveal(room, reader.id, 'go')
    reveal(room, players[1].id, 'answer')
    reveal(room, players[1].id, 'question')

    expect(room.reveals[0]).toMatchObject({
      playerId: reader.id,
      nickname: reader.nickname,
      authorId: assignedCard.authorId,
      authorNickname: assignedCard.authorNickname,
    })
    expect(room.reveals).toHaveLength(2)
    expect(room.answerReveals[0].authorNickname).toBe(
      room.cards.find((card) => card.id === room.assignments[players[1].id]).authorNickname,
    )
    expect(room.answerReveals[0].authorId).toBe(room.reveals[1].authorId)
    expect(room.answerReveals[0].authorNickname).toBe(room.reveals[1].authorNickname)
    expect(room.players.map(({ id, nickname }) => ({ id, nickname }))).toEqual(playerIdentities)
  })

  it('allows one player at a time to answer, reveal their question, and reveal the starter answer', () => {
    const { room, players } = createPlayers(3)
    setUseConfiguredOrder(room, false)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)

    reveal(room, players[0].id, 'go')
    reveal(room, players[2].id, 'answer')
    expect(() => reveal(room, players[1].id, 'answer'))
      .toThrow('Wait until the current player advances before choosing Answer.')
    expect(() => reveal(room, players[1].id, 'question'))
      .toThrow('It is not your turn to select Question.')
    reveal(room, players[2].id, 'question')
    expect(room.currentAnswer).toBeNull()
    expect(room.reveals.map(({ type }) => type)).toEqual(['question', 'question'])

    reveal(room, players[1].id, 'answer')
    expect(() => reveal(room, players[2].id, 'answer'))
      .toThrow('You have already taken your Answer turn.')
    reveal(room, players[1].id, 'question')
    expect(room.nextReveal).toEqual({ playerId: players[0].id, type: 'answer' })
    expect(room.currentAnswer.playerId).toBe(players[0].id)
    expect(() => reveal(room, players[0].id, 'finish'))
      .toThrow('Choose a valid round action.')
    expect(() => reveal(room, players[1].id, 'answer'))
      .toThrow('It is not your turn to reveal the final Answer.')
    reveal(room, players[0].id, 'answer')

    expect(room.reveals.map(({ playerId, type }) => [playerId, type])).toEqual([
      ['player-1', 'question'],
      ['player-3', 'answer'],
      ['player-3', 'question'],
      ['player-2', 'answer'],
      ['player-2', 'question'],
      ['player-1', 'answer'],
    ])
    expect(room.phase).toBe('completed')
  })

  it('pairs each question with the next answer in the completed reveal sequence', () => {
    const reveals = [
      { type: 'question', text: 'Question 1' },
      { type: 'answer', text: 'Answer 2' },
      { type: 'question', text: 'Question 2' },
      { type: 'answer', text: 'Answer 3' },
      { type: 'question', text: 'Question 3' },
      { type: 'answer', text: 'Answer 1' },
    ]

    expect(pairRevealsBySequence(reveals)).toEqual([
      { question: reveals[0], answer: reveals[1] },
      { question: reveals[2], answer: reveals[3] },
      { question: reveals[4], answer: reveals[5] },
    ])
  })

  it('archives the completed round and starts card collection when another round is selected', () => {
    const { room, players } = createPlayers(2)
    completeTwoPlayerRound(room, players)
    const finalAnswer = room.reveals.at(-1)

    expect(room.phase).toBe('completed')
    expect(finalAnswer.type).toBe('answer')
    expect(room.history).toEqual([])

    addPlayer(room, {
      id: 'between-rounds-player',
      nickname: 'New Player',
      token: 'new-player-token',
    })
    beginNextRound(room)

    expect(room.phase).toBe('submitting')
    expect(room.roundNumber).toBe(2)
    expect(room.reveals).toEqual([])
    expect(room.cards).toEqual([])
    expect(room.players).toHaveLength(3)
    expect(everyoneSubmitted(room)).toBe(false)
    expect(room.history).toHaveLength(1)
    expect(room.history[0].roundNumber).toBe(1)
    expect(room.history[0].reveals.at(-1)).toEqual(finalAnswer)
  })

  it('requires two active players before starting a new round without changing completed state', () => {
    const { room, players } = createPlayers(2)
    completeTwoPlayerRound(room, players)
    removePlayer(room, players[1].id)
    const completedReveals = [...room.reveals]

    expect(() => beginNextRound(room))
      .toThrow('At least 2 active players are required to start a round.')
    expect(room.phase).toBe('completed')
    expect(room.reveals).toEqual(completedReveals)
    expect(room.history).toEqual([])
  })

  it('ends a game into a reviewable lobby and closes a room without clearing its history', () => {
    const { room, players } = createPlayers(2)
    completeTwoPlayerRound(room, players)
    const finalAnswer = room.reveals.at(-1)

    endGame(room)

    expect(room.phase).toBe('lobby')
    expect(room.gameEnded).toBe(true)
    expect(room.history).toHaveLength(1)
    expect(room.history[0].reveals.at(-1)).toEqual(finalAnswer)
    expect(() => closeRoom(room)).not.toThrow()
    expect(room.phase).toBe('closed')
    expect(room.history).toHaveLength(1)
  })

  it('does not allow closing a room before ending the game', () => {
    const { room } = createPlayers(2)

    expect(() => closeRoom(room)).toThrow('End the game before closing the room.')
  })

  it('removes a leaver’s assigned card while keeping their submitted card in play for its recipient', () => {
    const { room, players } = createPlayers(3)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)
    const leavingPlayer = players[1]
    const theirSubmittedCard = room.cards.find((card) => card.authorId === leavingPlayer.id)
    const recipientId = Object.entries(room.assignments)
      .find(([, cardId]) => cardId === theirSubmittedCard.id)[0]

    removePlayer(room, leavingPlayer.id)

    expect(room.assignments[leavingPlayer.id]).toBeUndefined()
    expect(room.cards).toContainEqual(theirSubmittedCard)
    expect(room.assignments[recipientId]).toBe(theirSubmittedCard.id)
  })

  it('continues the reveal chain after a player leaves during a round', () => {
    const { room, players } = createPlayers(3)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)
    reveal(room, players[0].id, 'go')
    removePlayer(room, players[1].id)

    expect(room.nextReveal).toBeNull()
    reveal(room, players[2].id, 'answer')
    reveal(room, players[2].id, 'question')
    reveal(room, players[0].id, 'answer')

    expect(room.phase).toBe('completed')
  })

  it('keeps a round active when a timed-out player is removed from the room', () => {
    const { room, players } = createPlayers(2)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)
    reveal(room, players[0].id, 'go')
    room.players[1].connected = false
    room.players[1].disconnectedAt = 1000

    removeExpiredDisconnectedPlayer(room, players[1].id, 31_000)

    expect(room.phase).toBe('revealing')
    expect(room.nextReveal).toEqual({ playerId: players[0].id, type: 'answer' })
    expect(room.players[1].rejoinable).toBe(true)
  })

  it('cancels submissions when fewer than two round players remain', () => {
    const { room, players } = createPlayers(3)
    startRound(room)
    room.players[0].connected = false
    room.players[0].disconnectedAt = 1_000
    removeExpiredDisconnectedPlayerFromRound(room, players[0].id, 31_000)

    room.players[1].connected = false
    room.players[1].disconnectedAt = 1_000
    removeExpiredDisconnectedPlayer(room, players[1].id, 31_000)

    expect(room.phase).toBe('lobby')
    expect(room.roundNumber).toBe(0)
    expect(room.players.filter((player) => !player.removed)).toHaveLength(2)
  })

  it('requires remaining players to reconnect before resuming', () => {
    const { room, players } = createPlayers(2)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)
    reveal(room, players[0].id, 'go')
    pauseRound(room)
    room.players[1].connected = false

    expect(() => resumeRound(room))
      .toThrow('All remaining active players must be connected before resuming.')
  })

  it('rejects removal before the reconnect grace period ends', () => {
    const { room, players } = createPlayers(2)
    room.players[1].connected = false
    room.players[1].disconnectedAt = 1000

    expect(() => removeExpiredDisconnectedPlayer(room, players[1].id, 30_999))
      .toThrow('Wait until the 30-second reconnect window has passed.')
  })

  it('defers an unavailable player until the other players have answered', () => {
    const { room, players } = createPlayers(3)
    setUseConfiguredOrder(room, false)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)
    reveal(room, players[0].id, 'go')
    room.players[1].connected = false
    room.players[1].disconnectedAt = 1000

    skipDisconnectedPlayer(room, players[1].id, 31_000)

    expect(canPlayerAnswer(room, players[1].id)).toBe(false)
    expect(canPlayerAnswer(room, players[2].id)).toBe(true)
    expect(() => reveal(room, players[1].id, 'answer'))
      .toThrow('Wait until the other available players have answered.')

    reveal(room, players[2].id, 'answer')
    reveal(room, players[2].id, 'question')

    expect(canPlayerAnswer(room, players[1].id)).toBe(true)
    room.players[1].connected = true
    room.players[1].disconnectedAt = null
    reveal(room, players[1].id, 'answer')
    reveal(room, players[1].id, 'question')
    reveal(room, players[0].id, 'answer')

    expect(room.phase).toBe('completed')
    expect(room.reveals.filter((item) => item.playerId === players[1].id))
      .toHaveLength(2)
  })

  it('allows a deferred player to be skipped again and finish without their turn', () => {
    const { room, players } = createPlayers(3)
    setUseConfiguredOrder(room, false)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)
    reveal(room, players[0].id, 'go')
    room.players[1].connected = false
    room.players[1].disconnectedAt = 1000
    skipDisconnectedPlayer(room, players[1].id, 31_000)
    reveal(room, players[2].id, 'answer')
    reveal(room, players[2].id, 'question')

    skipDisconnectedPlayer(room, players[1].id, 32_000)

    expect(room.nextReveal).toEqual({ playerId: players[0].id, type: 'answer' })
    reveal(room, players[0].id, 'answer')

    expect(room.phase).toBe('completed')
    expect(room.reveals.some((item) => item.playerId === players[1].id)).toBe(false)
  })

  it('allows the disconnected starter final Answer to be skipped twice', () => {
    const { room, players } = createPlayers(2)
    setUseConfiguredOrder(room, false)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)
    reveal(room, players[0].id, 'go')
    reveal(room, players[1].id, 'answer')
    reveal(room, players[1].id, 'question')
    room.players[0].connected = false
    room.players[0].disconnectedAt = 1000

    skipDisconnectedPlayer(room, players[0].id, 31_000)
    expect(room.phase).toBe('revealing')
    expect(room.deferredPlayerIds).toContain(players[0].id)

    skipDisconnectedPlayer(room, players[0].id, 32_000)

    expect(room.phase).toBe('completed')
    expect(room.reveals.at(-1).type).toBe('question')
  })

  it('removes a disconnected player from the round while keeping their card in play for its recipient', () => {
    const { room, players } = createPlayers(3)
    startRound(room)
    submitForEveryone(room, players)
    distributeCards(room, () => 0.4)
    const departingPlayer = players[1]
    const theirSubmittedCard = room.cards.find((card) => card.authorId === departingPlayer.id)
    const recipientId = Object.entries(room.assignments)
      .find(([, cardId]) => cardId === theirSubmittedCard.id)[0]
    room.players[1].connected = false
    room.players[1].disconnectedAt = 1000

    removeExpiredDisconnectedPlayerFromRound(room, departingPlayer.id, 31_000)

    expect(room.players[1].removed).toBe(false)
    expect(room.assignments[departingPlayer.id]).toBeUndefined()
    expect(room.cards).toContainEqual(theirSubmittedCard)
    expect(room.assignments[recipientId]).toBe(theirSubmittedCard.id)
  })

  it('restores a removed player before Shuffle so they can submit under the same nickname', () => {
    const { room, players } = createPlayers(3)
    startRound(room)
    submitForEveryone(room, players)
    room.players[1].connected = false
    room.players[1].disconnectedAt = 1000
    removeExpiredDisconnectedPlayer(room, players[1].id, 31_000)

    restoreRemovedPlayer(room, players[1].id)

    expect(room.players[1]).toMatchObject({
      removed: false,
      nickname: players[1].nickname,
    })
    expect(room.roundPlayerIds).toContain(players[1].id)
    submitCard(room, players[1].id, 'What if they came back?', 'They would play.')
    expect(room.cards.some((card) => card.authorId === players[1].id)).toBe(true)
  })
})
