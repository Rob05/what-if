export function getRevealCardField(room) {
  if (room.phase !== 'revealing' || !room.myAnswer) {
    return null
  }

  return {
    type: 'answer',
    text: room.myAnswer.text,
    authorNickname: room.myAnswer.authorNickname,
  }
}

export function getCompletedFinalAnswer(room) {
  if (room.phase !== 'completed' || room.myPlayerId !== room.starterId) {
    return null
  }

  const finalReveal = room.reveals.at(-1)
  return finalReveal?.type === 'answer' ? finalReveal : null
}
