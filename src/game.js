export const MIN_PLAYERS = 2
export const MAX_FIELD_LENGTH = 500
export const MIN_NAME_LENGTH = 4
export const MAX_NAME_LENGTH = 39
export const RECONNECT_GRACE_MS = 30_000
export const SHUFFLE_FALLBACK_MS = 120_000

export function normalizeRoomName(value) {
  const roomName = typeof value === 'string' ? value.trim() : ''
  if (!roomName) {
    throw new Error('Enter a room name.')
  }
  if ([...roomName].length < MIN_NAME_LENGTH || [...roomName].length > MAX_NAME_LENGTH) {
    throw new Error(`Room names must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`)
  }
  return roomName
}

export function normalizeNickname(value) {
  const nickname = typeof value === 'string' ? value.trim() : ''
  if (!nickname) {
    throw new Error('Enter a nickname to join.')
  }
  if ([...nickname].length < MIN_NAME_LENGTH || [...nickname].length > MAX_NAME_LENGTH) {
    throw new Error(`Nicknames must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`)
  }
  return nickname
}

export function pairRevealsBySequence(reveals) {
  return reveals.flatMap((reveal, index) => {
    if (reveal.type !== 'question') {
      return []
    }

    const answer = reveals.slice(index + 1).find((item) => item.type === 'answer')
    return answer ? [{ question: reveal, answer }] : []
  })
}

export function createRoom(roomId, now = Date.now(), roomName = null) {
  return {
    id: roomId,
    roomName,
    createdAt: now,
    lastActivityAt: now,
    phase: 'lobby',
    roundNumber: 0,
    history: [],
    gameEnded: false,
    players: [],
    roundPlayerIds: [],
    cards: [],
    assignments: {},
    starterId: null,
    nextReveal: null,
    reveals: [],
    answerReveals: [],
    currentAnswer: null,
    answeredPlayerIds: [],
    pausedAt: null,
    submittingStartedAt: null,
  }
}

export function addPlayer(room, { id, nickname, token, now = Date.now() }) {
  if (!['lobby', 'completed', 'submitting'].includes(room.phase)) {
    throw new Error('You can only join between rounds or before cards are shuffled.')
  }

  const cleanNickname = normalizeNickname(nickname)
  if (activePlayers(room).some(
    (player) => player.nickname.toLocaleLowerCase() === cleanNickname.toLocaleLowerCase(),
  )) {
    throw new Error('That nickname is already in this room.')
  }

  room.players.push({
    id,
    nickname: cleanNickname,
    token,
    connected: false,
    connectionId: null,
    disconnectedAt: now,
    removed: false,
  })
  if (room.phase === 'submitting') {
    room.roundPlayerIds ??= activePlayers(room).map((player) => player.id)
    if (!room.roundPlayerIds.includes(id)) {
      room.roundPlayerIds.push(id)
    }
  }
  room.lastActivityAt = now
}

export function activePlayers(room) {
  return room.players.filter((player) => !player.removed)
}

export function startRound(room) {
  if (room.phase !== 'lobby') {
    throw new Error('A round is already in progress.')
  }
  if (activePlayers(room).length < MIN_PLAYERS) {
    throw new Error(`At least ${MIN_PLAYERS} active players are required to start a round.`)
  }

  room.phase = 'submitting'
  room.roundPlayerIds = activePlayers(room).map((player) => player.id)
  room.submittingStartedAt = Date.now()
  room.gameEnded = false
  room.roundNumber += 1
  room.cards = []
  room.assignments = {}
  room.starterId = null
  room.nextReveal = null
  room.reveals = []
  room.answerReveals = []
  room.currentAnswer = null
  room.answeredPlayerIds = []
  room.pausedAt = null
}

export function beginNextRound(room) {
  if (room.phase !== 'completed') {
    throw new Error('The round is not complete.')
  }
  if (activePlayers(room).length < MIN_PLAYERS) {
    throw new Error(`At least ${MIN_PLAYERS} active players are required to start a round.`)
  }

  archiveCompletedRound(room)
  resetRound(room)
  room.phase = 'lobby'
  room.gameEnded = false
  startRound(room)
}

export function endGame(room) {
  if (room.phase !== 'completed') {
    throw new Error('The round is not complete.')
  }
  archiveCompletedRound(room)
  resetRound(room)
  room.phase = 'lobby'
  room.gameEnded = true
}

export function closeRoom(room) {
  if (room.phase !== 'lobby' || !room.gameEnded) {
    throw new Error('End the game before closing the room.')
  }
  room.phase = 'closed'
}

export function submitCard(room, playerId, question, answer) {
  const player = requireActivePlayer(room, playerId)
  if (room.phase !== 'submitting') {
    throw new Error('Cards are not being collected right now.')
  }
  if (room.cards.some((card) => card.authorId === playerId)) {
    throw new Error('You have already submitted a card this round.')
  }

  const cleanQuestion = question.trim()
  const cleanAnswer = answer.trim()
  if (!/^what if(?:\s|[.!?…]|$)/i.test(cleanQuestion)) {
    throw new Error('Your question must begin with “What if”.')
  }
  if (!cleanAnswer) {
    throw new Error('Enter an answer before submitting.')
  }
  if (cleanQuestion.length > MAX_FIELD_LENGTH || cleanAnswer.length > MAX_FIELD_LENGTH) {
    throw new Error(`Questions and answers must be ${MAX_FIELD_LENGTH} characters or fewer.`)
  }

  room.cards.push({
    id: crypto.randomUUID(),
    authorId: player.id,
    authorNickname: player.nickname,
    question: cleanQuestion,
    answer: cleanAnswer,
  })
}

export function everyoneSubmitted(room) {
  const submittedIds = new Set(room.cards.map((card) => card.authorId))
  const players = roundPlayers(room)
  return players.length >= MIN_PLAYERS && players.every((player) => submittedIds.has(player.id))
}

export function canShuffle(room, now = Date.now()) {
  if (room.phase !== 'submitting') {
    return false
  }
  if (everyoneSubmitted(room)) {
    return true
  }
  const submittedIds = new Set(room.cards.map((card) => card.authorId))
  const submittedPlayers = roundPlayers(room).filter((player) => submittedIds.has(player.id))
  return submittedPlayers.length >= MIN_PLAYERS
    && now >= (room.submittingStartedAt ?? room.lastActivityAt ?? now) + SHUFFLE_FALLBACK_MS
}

export function distributeCards(room, random = Math.random, now = Date.now()) {
  if (!canShuffle(room, now)) {
    throw new Error('Wait until every active player has submitted a card.')
  }

  const cardsByAuthor = new Map(room.cards.map((card) => [card.authorId, card]))
  const shuffled = roundPlayers(room).filter((player) => cardsByAuthor.has(player.id))
  if (shuffled.length < MIN_PLAYERS) {
    throw new Error(`At least ${MIN_PLAYERS} players must submit a card before shuffling.`)
  }
  room.roundPlayerIds = shuffled.map((player) => player.id)

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.min(index, Math.floor(random() * (index + 1)))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }

  const offset = Math.min(
    shuffled.length - 1,
    1 + Math.floor(random() * (shuffled.length - 1)),
  )
  room.assignments = Object.fromEntries(
    shuffled.map((recipient, index) => {
      const card = cardsByAuthor.get(shuffled[(index + offset) % shuffled.length].id)
      return [recipient.id, card.id]
    }),
  )
  room.phase = 'revealing'
}

export function reveal(room, playerId, type) {
  requireRoundPlayer(room, playerId)
  if (room.phase !== 'revealing') {
    throw new Error('There is nothing to reveal right now.')
  }
  if (!['go', 'answer', 'question'].includes(type)) {
    throw new Error('Choose a valid round action.')
  }

  if (type === 'go') {
    if (room.starterId) {
      throw new Error('A player has already chosen to go first.')
    }
    room.starterId = playerId
    room.reveals.push(createReveal(room, playerId, 'question'))
    return
  }

  if (!room.starterId) {
    throw new Error('A player must select Go before the round can continue.')
  }

  if (type === 'answer') {
    if (room.nextReveal?.type === 'answer') {
      if (room.nextReveal.playerId !== playerId) {
        throw new Error('It is not your turn to reveal the final Answer.')
      }
      if (!room.currentAnswer || room.currentAnswer.playerId !== playerId) {
        throw new Error('The final Answer is not available.')
      }
      room.answerReveals.push(room.currentAnswer)
      room.currentAnswer = null
      addOnce(room.answeredPlayerIds, playerId)
      completeRound(room)
      return
    }
    if (playerId === room.starterId) {
      throw new Error('The starting player reveals their Answer at the end of the round.')
    }
    if (room.answeredPlayerIds.includes(playerId)) {
      throw new Error('You have already taken your Answer turn.')
    }
    if (room.nextReveal || room.currentAnswer) {
      throw new Error('Wait until the current player advances before choosing Answer.')
    }
    room.currentAnswer = createReveal(room, playerId, 'answer')
    room.nextReveal = { playerId, type: 'question' }
    return
  }

  if (room.nextReveal?.playerId !== playerId || room.nextReveal.type !== type) {
    throw new Error(`It is not your turn to select Question.`)
  }

  room.reveals.push(createReveal(room, playerId, 'question'))
  room.answerReveals.push(room.currentAnswer)
  room.currentAnswer = null
  room.nextReveal = null
  addOnce(room.answeredPlayerIds, playerId)
  offerNextAnswerOrStarterAnswer(room)
  return
}

export function pauseRound(room, now = Date.now()) {
  if (room.phase !== 'revealing') {
    return false
  }
  room.phase = 'paused'
  room.pausedAt = now
  return true
}

export function resumeRound(room) {
  if (room.phase !== 'paused') {
    throw new Error('The round is not paused.')
  }
  const players = roundPlayers(room)
  if (!players.length || players.some((player) => !player.connected)) {
    throw new Error('All remaining active players must be connected before resuming.')
  }
  room.phase = 'revealing'
  room.pausedAt = null
}

export function removePlayer(room, playerId) {
  const player = requireActivePlayer(room, playerId)
  if (['submitting', 'revealing', 'paused'].includes(room.phase)) {
    room.roundPlayerIds ??= activePlayers(room).map((item) => item.id)
  }
  player.removed = true
  player.connected = false
  player.connectionId = null
  player.disconnectedAt = null
  room.roundPlayerIds = (room.roundPlayerIds ?? []).filter((id) => id !== playerId)

  if (room.phase === 'submitting') {
    room.cards = room.cards.filter((card) => card.authorId !== playerId)
    if (activePlayers(room).length < MIN_PLAYERS) {
      room.phase = 'lobby'
      room.roundNumber = Math.max(0, room.roundNumber - 1)
      room.cards = []
      room.roundPlayerIds = []
      room.submittingStartedAt = null
    }
  }
  if (['revealing', 'paused'].includes(room.phase) && room.assignments[playerId]) {
    delete room.assignments[playerId]
    if (room.starterId === playerId) {
      room.currentAnswer = null
      room.nextReveal = null
      if (room.reveals.length) {
        completeRound(room)
      } else {
        room.starterId = null
      }
    } else if (room.nextReveal?.playerId === playerId) {
      if (room.nextReveal.type === 'question') {
        room.currentAnswer = null
        room.nextReveal = null
      } else {
        room.nextReveal = null
      }
    }
    room.answeredPlayerIds = room.answeredPlayerIds.filter((id) => id !== playerId)
    if (['revealing', 'paused'].includes(room.phase) && room.starterId && !room.nextReveal) {
      offerNextAnswerOrStarterAnswer(room)
    }
  }
}

export function removeExpiredDisconnectedPlayer(room, playerId, now = Date.now()) {
  const player = requireActivePlayer(room, playerId)
  if (player.connected || !player.disconnectedAt) {
    throw new Error('That player is not disconnected.')
  }
  if (now - player.disconnectedAt < RECONNECT_GRACE_MS) {
    throw new Error('Wait until the 30-second reconnect window has passed.')
  }
  removePlayer(room, playerId)
}

export function roomIsExpired(room) {
  return activePlayers(room).length === 0
}

export function requireActivePlayer(room, playerId) {
  const player = room.players.find((item) => item.id === playerId && !item.removed)
  if (!player) {
    throw new Error('Your player session is no longer in this room.')
  }
  return player
}

export function roundPlayers(room) {
  const roundPlayerIds = new Set(
    room.roundPlayerIds ?? activePlayers(room).map((player) => player.id),
  )
  return activePlayers(room).filter((player) => roundPlayerIds.has(player.id))
}

export function requireRoundPlayer(room, playerId) {
  const player = requireActivePlayer(room, playerId)
  if (!roundPlayers(room).some((item) => item.id === playerId)) {
    throw new Error('You are not taking part in this round.')
  }
  return player
}

function createReveal(room, playerId, type) {
  const player = requireRoundPlayer(room, playerId)
  const cardId = room.assignments[playerId]
  const card = room.cards.find((item) => item.id === cardId)
  if (!card) {
    throw new Error('Your assigned card is no longer in play.')
  }
  const author = room.players.find((item) => item.id === card.authorId)
  if (!author) {
    throw new Error('The author of your assigned card could not be found.')
  }
  return {
    playerId,
    nickname: player.nickname,
    authorId: card.authorId,
    authorNickname: card.authorNickname ?? author.nickname,
    type,
    text: card[type],
  }
}

function offerNextAnswerOrStarterAnswer(room) {
  const answered = new Set(room.answeredPlayerIds)
  const nextAnswerer = roundPlayers(room).find(
    (player) => player.id !== room.starterId && !answered.has(player.id),
  )
  if (nextAnswerer) {
    return
  }

  room.currentAnswer = createReveal(room, room.starterId, 'answer')
  room.nextReveal = { playerId: room.starterId, type: 'answer' }
}

function addOnce(list, value) {
  if (!list.includes(value)) {
    list.push(value)
  }
}

function completeRound(room) {
  const questions = room.reveals.filter((reveal) => reveal.type === 'question')
  const answers = [...room.answerReveals]
  if (room.currentAnswer) {
    answers.push(room.currentAnswer)
  }
  room.reveals = questions.flatMap((question, index) => {
    const answer = answers[index]
    return answer ? [question, answer] : [question]
  })
  room.phase = 'completed'
  room.nextReveal = null
  room.currentAnswer = null
  room.answerReveals = []
  room.pausedAt = null
}

function archiveCompletedRound(room) {
  room.history ??= []
  if (!room.reveals.length || room.history.some((round) => round.roundNumber === room.roundNumber)) {
    return
  }
  room.history.push({
    roundNumber: room.roundNumber,
    reveals: room.reveals.map((item) => ({ ...item })),
    completedAt: Date.now(),
  })
}

function resetRound(room) {
  room.roundPlayerIds = []
  room.cards = []
  room.assignments = {}
  room.starterId = null
  room.nextReveal = null
  room.reveals = []
  room.answerReveals = []
  room.currentAnswer = null
  room.answeredPlayerIds = []
  room.pausedAt = null
  room.submittingStartedAt = null
}
