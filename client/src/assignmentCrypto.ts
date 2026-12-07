import type { Assignee, Assignment, EncryptedAssignment } from './api'

export interface EncryptedAssignmentParticipant {
  assigneeId: string
  contentEncrypted: string
  reportEncrypted: string
}

export function getTokenFromPublicUrl(publicUrl: string): string {
  const url = new URL(publicUrl, window.location.origin)
  const match = url.pathname.match(/^\/public\/([^/]+)$/)
  if (!match) throw new Error('An assignee link is missing or invalid.')
  return decodeURIComponent(match[1])
}

function assigneeId(value: Assignee | string): string {
  if (typeof value === 'string') return value
  const id = value._id ?? value.id
  if (!id) throw new Error('An assignment is missing an assignee ID.')
  return id
}

async function keyFromToken(token: string): Promise<CryptoKey> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('End-to-end encryption requires HTTPS or localhost.')
  }
  const material = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token),
  )
  return globalThis.crypto.subtle.importKey('raw', material, 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ])
}

function encode(bytes: Uint8Array): string {
  let binary = ''
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  return btoa(binary)
}

function decode(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0))
}

export async function encryptForAssignee(
  value: string,
  token: string,
): Promise<string> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await keyFromToken(token),
    new TextEncoder().encode(value),
  )
  return `${encode(iv)}.${encode(new Uint8Array(encrypted))}`
}

export async function decryptForAssignee(
  value: string,
  token: string,
): Promise<string> {
  const [encodedIv, encodedCiphertext, ...extra] = value.split('.')
  if (!encodedIv || !encodedCiphertext || extra.length || !/^[A-Za-z0-9+/]+=*$/.test(encodedIv) ||
      !/^[A-Za-z0-9+/]+=*$/.test(encodedCiphertext)) {
    throw new Error('Encrypted assignment data is invalid.')
  }
  try {
    const plaintext = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: decode(encodedIv) },
      await keyFromToken(token),
      decode(encodedCiphertext),
    )
    return new TextDecoder().decode(plaintext)
  } catch {
    throw new Error('Could not decrypt assignment data. Check the assignee link and try again.')
  }
}

export async function encryptAssignmentForAssignee(
  title: string,
  description: string,
  report: string,
  token: string,
  id: string,
): Promise<EncryptedAssignmentParticipant> {
  return {
    assigneeId: id,
    contentEncrypted: await encryptForAssignee(
      JSON.stringify({ title, description }),
      token,
    ),
    reportEncrypted: await encryptForAssignee(report, token),
  }
}

export async function decryptAssignment(
  assignment: EncryptedAssignment,
  tokens: Map<string, string>,
): Promise<Assignment> {
  const participants = await Promise.all(
    assignment.participants.map(async (participant) => {
      const id = assigneeId(participant.assignee)
      const token = tokens.get(id)
      if (!token) throw new Error('An assignee link is unavailable for an assignment.')
      let title = assignment.title ?? ''
      let description = assignment.description ?? ''
      if (participant.contentEncrypted) {
        const content = JSON.parse(
          await decryptForAssignee(participant.contentEncrypted, token),
        ) as { title?: unknown; description?: unknown }
        if (typeof content.title !== 'string' || typeof content.description !== 'string') {
          throw new Error('Decrypted assignment data has an invalid format.')
        }
        title = content.title
        description = content.description
      }
      const report = participant.reportEncrypted
        ? await decryptForAssignee(participant.reportEncrypted, token)
        : participant.report ?? ''
      return { ...participant, report, decryptedTitle: title, decryptedDescription: description }
    }),
  )
  const firstParticipant = participants[0]
  return {
    ...assignment,
    title: firstParticipant?.decryptedTitle ?? assignment.title ?? '',
    description: firstParticipant?.decryptedDescription ?? assignment.description ?? '',
    participants: participants.map(({ decryptedTitle: _title, decryptedDescription: _description, ...participant }) => participant),
  }
}

export function getAssigneeTokens(assignees: Assignee[]): Map<string, string> {
  const tokens = new Map<string, string>()
  for (const assignee of assignees) {
    const id = assignee._id ?? assignee.id
    if (!id || !assignee.publicUrl) continue
    tokens.set(id, getTokenFromPublicUrl(assignee.publicUrl))
  }
  return tokens
}

export async function encryptLegacyAssignment(
  assignment: EncryptedAssignment,
  tokens: Map<string, string>,
): Promise<EncryptedAssignmentParticipant[]> {
  return Promise.all(
    assignment.participants.map(async (participant) => {
      const id = assigneeId(participant.assignee)
      const token = tokens.get(id)
      if (!token) throw new Error('An assignee link is unavailable while migrating existing assignments.')
      const hasContent = Boolean(participant.contentEncrypted)
      const hasReport = Boolean(participant.reportEncrypted)
      if (hasContent && hasReport) {
        return {
          assigneeId: id,
          contentEncrypted: participant.contentEncrypted!,
          reportEncrypted: participant.reportEncrypted!,
        }
      }
      if (!assignment.title && !hasContent) {
        throw new Error('An existing assignment is missing its title and encrypted content.')
      }
      return {
        assigneeId: id,
        contentEncrypted: hasContent
          ? participant.contentEncrypted!
          : await encryptForAssignee(
              JSON.stringify({
                title: assignment.title ?? '',
                description: assignment.description ?? '',
              }),
              token,
            ),
        reportEncrypted: hasReport
          ? participant.reportEncrypted!
          : await encryptForAssignee(participant.report ?? '', token),
      }
    }),
  )
}
