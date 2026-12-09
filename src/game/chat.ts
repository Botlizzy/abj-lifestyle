export const MAX_CHAT_MESSAGE_LENGTH = 300

export type ChatMessageValidation =
  | { ok: true; message: string }
  | { ok: false; reason: string }

export function validateChatMessage(input: string): ChatMessageValidation {
  const message = input.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!message) return { ok: false, reason: 'Write a message before sending.' }
  if ([...message].length > MAX_CHAT_MESSAGE_LENGTH) {
    return { ok: false, reason: `Messages must be ${MAX_CHAT_MESSAGE_LENGTH} characters or fewer.` }
  }
  return { ok: true, message }
}
