import { describe, expect, it } from 'vitest'
import { MAX_CHAT_MESSAGE_LENGTH, validateChatMessage } from '../src/game/chat'

describe('live chat message validation', () => {
  it('normalizes whitespace and strips control characters', () => {
    expect(validateChatMessage('  Hello\n\u0000there  ')).toEqual({ ok: true, message: 'Hello there' })
  })

  it('rejects empty or control-only messages', () => {
    expect(validateChatMessage(' \n\t ')).toEqual({ ok: false, reason: 'Write a message before sending.' })
  })

  it('accepts exactly 300 Unicode code points', () => {
    const message = '😀'.repeat(MAX_CHAT_MESSAGE_LENGTH)
    expect([...message]).toHaveLength(MAX_CHAT_MESSAGE_LENGTH)
    expect(validateChatMessage(message)).toEqual({ ok: true, message })
  })

  it('rejects messages longer than 300 Unicode code points', () => {
    expect(validateChatMessage('😀'.repeat(MAX_CHAT_MESSAGE_LENGTH + 1))).toMatchObject({ ok: false })
  })

  it('keeps markup as plain text for safe textContent rendering', () => {
    expect(validateChatMessage('<img src=x onerror=alert(1)>')).toEqual({ ok: true, message: '<img src=x onerror=alert(1)>' })
  })
})
