import { AGENT_ID } from './agent.ts'
import { log as defaultLog } from './log.ts'
import type { Log } from './log.ts'

// Copy this agent to start a new one. It accepts the platform's webhook
// (a CloudEvents envelope that holds IDs only) and answers 200. It doesn't
// check who is calling: the Cloud Run service requires authentication and
// only the platform's service account may invoke it.

export const MAX_BODY_BYTES = 256 * 1024

const json = (
  status: number,
  body: unknown,
  headers?: Record<string, string>,
) => Response.json(body, { status, headers })

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

const text = (value: unknown) =>
  typeof value === 'string' ? value.slice(0, 200) : null

/** The body as text, or null once it passes the limit. */
async function readBody(request: Request) {
  const chunks: Array<Uint8Array> = []
  let size = 0
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength
    if (size > MAX_BODY_BYTES) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

export async function handleRequest(
  request: Request,
  log: Log = defaultLog,
): Promise<Response> {
  const { pathname } = new URL(request.url)
  if (pathname === '/' && request.method === 'GET')
    return json(200, { agent: AGENT_ID, status: 'ok' })
  if (pathname !== '/events') return json(404, { error: 'Not found' })
  if (request.method !== 'POST')
    return json(405, { error: 'Method not allowed' }, { allow: 'POST' })

  const body = await readBody(request)
  if (body === null) return json(413, { error: 'Body too large' })
  let event: Record<string, unknown>
  try {
    event = record(JSON.parse(body))
  } catch {
    return json(400, { error: 'Body is not JSON' })
  }
  const type = text(event.type)
  const id = text(event.id)
  if (!type || !id)
    return json(400, { error: 'Not a CloudEvents envelope: needs type and id' })

  const data = record(event.data)
  log({
    message: 'event received',
    type,
    outboxId: id,
    eventId: text(data.eventId),
    runId: text(data.runId),
  })
  return json(200, { ok: true })
}
