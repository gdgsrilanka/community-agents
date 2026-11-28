import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import { agentIds, checkAgent } from '../scripts/agents.ts'

const real = fileURLToPath(new URL('../agents', import.meta.url))
const root = mkdtempSync(join(tmpdir(), 'agents-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

function agent(id: string, files: Record<string, string>) {
  for (const [name, content] of Object.entries(files)) {
    const path = join(root, id, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
}

const manifest = (
  delivery = '{ auth: google-id-token }',
) => `apiVersion: agents.gdgsrilanka.org/v1
id: sample
version: 1.0.0
permissions: [event.read]
delivery: ${delivery}
`

const complete = (yaml: string) => ({
  'agent.yaml': yaml,
  VERSION: '1.0.0\n',
  'README.md': '',
  'src/server.ts': '',
})

describe('agent checks', () => {
  it('passes every agent in this repository', () => {
    expect(agentIds(real)).toContain('hello')
    expect(agentIds(real).flatMap((id) => checkAgent(real, id))).toEqual([])
  })

  it('reports missing files', () => {
    agent('empty', { VERSION: '1.0.0' })
    expect(checkAgent(root, 'empty')).toEqual([
      'empty: agent.yaml is missing',
      'empty: README.md is missing',
      'empty: src/server.ts is missing',
    ])
  })

  it('reports a version or ID that doesn’t match', () => {
    agent('other', { ...complete(manifest()), VERSION: '1.0.1\n' })
    expect(checkAgent(root, 'other')).toEqual([
      'other: id in agent.yaml must match the directory',
      'other: version in agent.yaml must match VERSION',
    ])
  })

  it('accepts a complete agent', () => {
    agent('sample', complete(manifest()))
    expect(checkAgent(root, 'sample')).toEqual([])
  })

  it.each([
    [
      'has no way to sign webhooks',
      '{}',
      'delivery.auth must be google-id-token or hmac',
    ],
    [
      'names an address',
      "{ auth: hmac, url: 'https://example.com/events' }",
      'delivery must not hold an address; the platform registry does',
    ],
  ])('reports a delivery section that %s', (_name, delivery, problem) => {
    agent('sample', complete(manifest(delivery)))
    expect(checkAgent(root, 'sample')).toEqual([`sample: ${problem}`])
  })
})
