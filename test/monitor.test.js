import { describe, expect, it } from 'vitest'
import worker, { Room, RoomDirectory } from '../worker/index.js'

class MemoryStorage {
  constructor() {
    this.values = new Map()
  }

  async get(key) {
    return this.values.get(key)
  }

  async put(key, value) {
    this.values.set(key, structuredClone(value))
  }

  async deleteAll() {
    this.values.clear()
  }

  async setAlarm() {}

  async deleteAlarm() {}
}

function createContext() {
  return {
    storage: new MemoryStorage(),
    blockConcurrencyWhile: (operation) => operation(),
    acceptWebSocket: () => {},
    getWebSockets: () => [],
  }
}

function createEnvironment() {
  const directory = new RoomDirectory(createContext())
  const rooms = new Map()
  const env = {
    ROOM_DIRECTORY: {
      idFromName: (name) => name,
      get: () => ({
        fetch: (request, init) => directory.fetch(new Request(request, init)),
      }),
    },
    ROOMS: {
      idFromName: (name) => name,
      get: (roomId) => {
        if (!rooms.has(roomId)) {
          rooms.set(roomId, new Room(createContext(), {
            ROOM_DIRECTORY: {
              idFromName: (name) => name,
              get: () => ({
                fetch: (request, init) => directory.fetch(new Request(request, init)),
              }),
            },
          }))
        }
        const room = rooms.get(roomId)
        return { fetch: (request, init) => room.fetch(new Request(request, init)) }
      },
    },
  }
  return { env, getRoom: (roomId) => rooms.get(roomId) }
}

function jsonRequest(url, method, body, headers = {}) {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

describe('read-only room monitor', () => {
  it('requires private-room access codes without adding a player', async () => {
    const { env, getRoom } = createEnvironment()
    const initialized = await worker.fetch(jsonRequest('https://game.test/api/rooms', 'POST', {
      roomName: 'Monitor Room',
      nickname: 'Host Player',
      isPrivate: true,
      accessCode: 'private code',
    }), env)
    const { roomId: createdRoomId, player } = await initialized.json()
    expect(createdRoomId).toBeTruthy()
    const room = getRoom(createdRoomId)

    const missingCode = await worker.fetch(jsonRequest(
      `https://game.test/api/rooms/${createdRoomId}/monitor`,
      'POST',
      {},
    ), env)
    const wrongCode = await worker.fetch(jsonRequest(
      `https://game.test/api/rooms/${createdRoomId}/monitor`,
      'POST',
      { accessCode: 'wrong code' },
    ), env)
    expect(missingCode.status).toBe(403)
    expect(wrongCode.status).toBe(403)

    const accepted = await worker.fetch(jsonRequest(
      `https://game.test/api/rooms/${createdRoomId}/monitor`,
      'POST',
      { accessCode: 'private code' },
    ), env)
    const payload = await accepted.json()

    expect(accepted.status).toBe(200)
    expect(payload.state.players.map(({ nickname }) => nickname)).toEqual(['Host Player'])
    expect(payload).not.toHaveProperty('player')
    expect(room.room.players).toHaveLength(1)
    expect(payload.state).not.toHaveProperty('accessCode')
    expect(JSON.stringify(payload)).not.toContain('private code')

    const monitorAsPlayer = await worker.fetch(jsonRequest(
      `https://game.test/api/rooms/${createdRoomId}`,
      'POST',
      { action: 'start-round', monitorToken: payload.monitorToken },
    ), env)
    expect(monitorAsPlayer.status).toBe(401)

    const invalidSocket = await worker.fetch(new Request(
      `https://game.test/api/rooms/${createdRoomId}/monitor/connect?token=invalid`,
      { headers: { Upgrade: 'websocket' } },
    ), env)
    expect(invalidSocket.status).toBe(401)
    expect(player.playerId).toBeTruthy()
  })

  it('waits for the starter to reveal the final Answer before showing the final pair', async () => {
    const { env, getRoom } = createEnvironment()
    const created = await worker.fetch(jsonRequest('https://game.test/api/rooms', 'POST', {
      roomName: 'Shared Screen',
      nickname: 'Host Player',
    }), env)
    const { roomId, player: host } = await created.json()
    const room = getRoom(roomId)
    const act = (player, action, fields = {}) => worker.fetch(jsonRequest(
      `https://game.test/api/rooms/${roomId}`,
      'POST',
      { action, ...player, ...fields },
    ), env)
    const joined = await act({}, 'join', { nickname: 'Guest Player' })
    const { player: guest } = await joined.json()
    const monitorResponse = await worker.fetch(jsonRequest(
      `https://game.test/api/rooms/${roomId}/monitor`,
      'POST',
      {},
    ), env)
    const { monitorToken } = await monitorResponse.json()
    const monitorState = async () => {
      const response = await worker.fetch(new Request(
        `https://game.test/api/rooms/${roomId}/monitor/state?token=${monitorToken}`,
      ), env)
      return (await response.json()).state
    }

    expect((await monitorState()).players.map(({ nickname }) => nickname)).toEqual([
      'Host Player',
      'Guest Player',
    ])
    expect((await monitorState()).currentTurnPlayerId).toBeNull()

    await act(host, 'start-round')
    expect((await monitorState()).players.every((player) => !player.submitted)).toBe(true)
    expect((await monitorState()).currentTurnPlayerId).toBeNull()
    await act(host, 'submit', {
      question: 'What if the clouds were made of popcorn?',
      answer: 'HOST_CARD_ANSWER',
    })
    expect((await monitorState()).players).toEqual([
      expect.objectContaining({ nickname: 'Host Player', submitted: true }),
      expect.objectContaining({ nickname: 'Guest Player', submitted: false }),
    ])
    await act(guest, 'submit', {
      question: 'What if the ocean turned purple?',
      answer: 'GUEST_CARD_ANSWER',
    })
    expect(await monitorState()).toMatchObject({
      phase: 'submitting',
      allSubmitted: true,
    })
    await act(host, 'shuffle-cards')
    expect(await monitorState()).toMatchObject({
      phase: 'revealing',
      currentQuestion: null,
      currentTurnPlayerId: null,
    })

    await act(host, 'reveal', { type: 'go' })
    const questionState = await monitorState()
    expect(questionState.currentTurnPlayerId).toBeNull()
    expect(questionState.currentQuestion).toMatchObject({
      playerId: host.playerId,
      playerNickname: 'Host Player',
      text: expect.any(String),
    })
    expect(questionState.expectedAnswerPlayerId).toBe(guest.playerId)
    expect(questionState.currentAnswer).toBeNull()

    await act(guest, 'reveal', { type: 'answer' })
    const answerState = await monitorState()
    expect(answerState.currentTurnPlayerId).toBe(guest.playerId)
    const visibleAnswer = room.room.currentAnswer.text
    expect(answerState.currentAnswer).toMatchObject({
      playerId: guest.playerId,
      playerNickname: 'Guest Player',
      text: visibleAnswer,
    })
    expect(['HOST_CARD_ANSWER', 'GUEST_CARD_ANSWER']).toContain(visibleAnswer)

    const hostStateResponse = await worker.fetch(new Request(
      `https://game.test/api/rooms/${roomId}?playerId=${host.playerId}&token=${host.token}`,
    ), env)
    const hostState = (await hostStateResponse.json()).state
    expect(hostState.myAnswer).toBeNull()
    expect(JSON.stringify(hostState)).not.toContain(visibleAnswer)

    await act(guest, 'reveal', { type: 'question' })
    const nextQuestionState = await monitorState()
    expect(nextQuestionState.currentQuestion.playerNickname).toBe('Guest Player')
    expect(nextQuestionState).toMatchObject({
      waitingForAnswer: 'Host Player',
      currentAnswer: null,
      currentTurnPlayerId: host.playerId,
    })
    const starterFinalAnswer = room.room.currentAnswer.text
    expect(JSON.stringify(nextQuestionState)).not.toContain(starterFinalAnswer)
    expect(JSON.stringify(nextQuestionState)).not.toContain(visibleAnswer)

    await act(host, 'reveal', { type: 'answer' })
    const completedState = await monitorState()
    expect(completedState.phase).toBe('completed')
    expect(completedState.currentTurnPlayerId).toBeNull()
    expect(completedState.currentQuestion).toBeNull()
    expect(completedState.currentAnswer).toBeNull()
    expect(completedState.finalPair.question.playerNickname).toBe('Guest Player')
    expect(completedState.finalPair.answer.playerNickname).toBe('Host Player')
    expect(completedState.finalPair.answer.text).toBe(starterFinalAnswer)
    expect(completedState.finalPair.answer.text).not.toBe(visibleAnswer)
    expect(JSON.stringify(completedState)).not.toContain(visibleAnswer)
  })
})
