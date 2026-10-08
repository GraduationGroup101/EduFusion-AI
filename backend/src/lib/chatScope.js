// Fail closed for unclassified legacy history. Only trusted, server-marked
// general exchanges since the last private/unclassified turn may leave here.
const isGuestMessage = (message) => message?.scope === 'general'
  && message.provenance === 'university_guest'
  && !['edufusion_records', 'lecture', 'private'].includes(message.source);
const toGuestHistory = (messages) => {
  let turns = [];
  for (let index = 0; index < messages.length; index += 2) {
    const user = messages[index], assistant = messages[index + 1];
    if (user?.role !== 'user' || assistant?.role !== 'assistant' || !isGuestMessage(user) || !isGuestMessage(assistant)) {
      turns = [];
      continue;
    }
    const turn = { user: String(user.content || '').slice(0, 2000), assistant: String(assistant.content || '').slice(0, 20000) };
    if (turn.user && turn.assistant) turns.push(turn);
  }
  return turns.slice(-5);
};
module.exports = { toGuestHistory };
