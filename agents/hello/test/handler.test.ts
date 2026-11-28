import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'yaml'
import { AGENT_ID } from '../src/agent.ts'
import { MAX_BODY_BYTES, handleRequest } from '../src/handler.ts'
import { runJob } from '../src/run-job.ts'

const post = (body: string, path = '/events') =>
  new Request(`http://localhost${path}`, { method: 'POST', body })

const event = JSON.stringify({
  specversion: '1.0',
  id: 'outbox-1',
  type: 'org.gdgsrilanka.agents.run.requested',
  data: { eventId: 'devfest', runId: 'outbox-1.hello', note: 'not logged' },
})

describe('hello webhook', () => {
  it('answers 200 and logs only the IDs', async () => {
    const log = vi.fn()
    const res = await handleRequest(post(event), log)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(log).toHaveBeenCalledExactlyOnceWith({
      message: 'event received',
      type: 'org.gdgsrilanka.agents.run.requested',
      outboxId: 'outbox-1',
      eventId: 'devfest',
      runId: 'outbox-1.hello',
    })
  })

  it.each([
    ['text that is not JSON', 'hello', 400],
    ['JSON that is not an event', '[1]', 400],
    ['a body over the limit', 'x'.repeat(MAX_BODY_BYTES + 1), 413],
  ])('refuses %s', async (_name, body, status) => {
    const log = vi.fn()
    expect((await handleRequest(post(body), log)).status).toBe(status)
    expect(log).not.toHaveBeenCalled()
  })

  it('takes only POST on /events', async () => {
    const res = await handleRequest(new Request('http://localhost/events'))
    expect(res.status).toBe(405)
    expect(res.headers.get('allow')).toBe('POST')
  })

  it('answers a health check with the manifest’s ID, and nothing else', async () => {
    const manifest = parse(
      readFileSync(new URL('../agent.yaml', import.meta.url), 'utf8'),
    )
    expect(AGENT_ID).toBe(manifest.id)
    const health = await handleRequest(new Request('http://localhost/'))
    expect(health.status).toBe(200)
    expect(await health.json()).toEqual({ agent: AGENT_ID, status: 'ok' })
    expect((await handleRequest(post(event, '/other'))).status).toBe(404)
  })
})

describe('hello job', () => {
  it('needs a run and an event', () => {
    expect(runJob({}, vi.fn())).toBe(1)
    expect(runJob({ RUN_ID: 'r', EVENT_ID: 'e' }, vi.fn())).toBe(0)
  })
})
