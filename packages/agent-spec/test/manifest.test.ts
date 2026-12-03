import { describe, expect, test } from 'bun:test'
import {
  agentManifestSchema,
  renderPrompt,
  trackersOf,
  unknownPlaceholders,
} from '../src/manifest.js'
import { logoProblem } from '../src/catalog.js'

const base = {
  apiVersion: 'agents.gdgsrilanka.org/v1',
  id: 'curator',
  name: 'Curator',
  description: 'Reviews proposals.',
  version: '1.0.0',
  authors: ['someone'],
  model: 'gemini-3.8-flash',
  input: { scope: 'cfp' },
  tools: ['list_proposals_for_review', 'suggest_review', 'finish'],
  limits: { calls: 20, writes: 5 },
  role: 'viewer',
}

const issues = (value: unknown) => {
  const r = agentManifestSchema.safeParse(value)
  return r.success ? [] : r.error.issues.map((i) => i.message)
}

describe('agent.yaml', () => {
  test('fills in defaults', () => {
    const m = agentManifestSchema.parse(base)
    expect(m.thinking).toBe('medium')
    expect(m.triggers).toEqual({ manual: true, schedule: null })
    expect(m.limits.outputTokens).toBe(16000)
    expect(m.capabilities).toEqual([])
    expect(m.platform.minApi).toBe(1)
  })

  test('rejects tools the platform does not have', () => {
    expect(
      issues({ ...base, tools: ['send_all_the_emails', 'finish'] }),
    ).toContain('There is no platform tool called send_all_the_emails.')
  })

  test('rejects tools from another scope', () => {
    expect(issues({ ...base, tools: ['update_item', 'finish'] })[0]).toMatch(
      /isn't available to cfp agents/,
    )
  })

  test('needs finish', () => {
    expect(issues({ ...base, tools: ['list_proposals_for_review'] })).toContain(
      'Every agent needs finish to report back.',
    )
  })

  test('write tools need room to write', () => {
    expect(issues({ ...base, limits: { calls: 5, writes: 0 } })).toContain(
      'It has write tools but may make no writes.',
    )
  })

  test('only workstream agents name a tracker', () => {
    expect(
      issues({ ...base, input: { scope: 'cfp', tracker: 'outreach' } }),
    ).toContain('Only workstream agents have a tracker.')
  })

  test('rejects unknown fields and admin', () => {
    expect(issues({ ...base, code: 'rm -rf /' }).length).toBeGreaterThan(0)
    expect(
      issues({ ...base, capabilities: ['admin.manage'] }).length,
    ).toBeGreaterThan(0)
  })

  test('caps the limits', () => {
    expect(issues({ ...base, limits: { calls: 500, writes: 5 } }).length).toBe(
      1,
    )
  })
})

describe('prompt placeholders', () => {
  const m = agentManifestSchema.parse({ ...base, short: 'Cura' })

  test('fills in known placeholders', () => {
    expect(
      renderPrompt(
        m,
        ' I am {{agent.name}} ({{ agent.short }}), {{limits.writes}} writes.\n',
      ),
    ).toBe('I am Curator (Cura), 5 writes.')
  })

  test('lists unknown ones', () => {
    expect(unknownPlaceholders('{{agent.name}} {{secrets.key}}')).toEqual([
      'secrets.key',
    ])
  })
})

describe('logos', () => {
  test('plain SVGs are fine', () => {
    expect(
      logoProblem(
        '<svg viewBox="0 0 8 8"><defs><linearGradient id="g"/></defs><rect fill="url(#g)"/></svg>',
      ),
    ).toBeNull()
  })

  test.each([
    ['<svg><script>alert(1)</script></svg>', /scripts/],
    ['<svg onload="alert(1)"></svg>', /event handlers/],
    [
      '<svg><a href="https://example.com"><rect/></a></svg>',
      /link within itself/,
    ],
    ['<svg><rect fill="url(https://example.com/x)"/></svg>', /url\(#/],
    ['<html><svg></svg></html>', /start with <svg/],
  ])('refuses %s', (svg, why) => {
    expect(logoProblem(svg)).toMatch(why)
  })
})

describe('trackers', () => {
  test('one or a list', () => {
    const one = agentManifestSchema.parse({
      ...base,
      input: { scope: 'workstream', tracker: 'content' },
      tools: ['list_posts', 'finish'],
    })
    const many = agentManifestSchema.parse({
      ...base,
      input: { scope: 'workstream', tracker: ['content', 'plan'] },
      tools: ['list_posts', 'finish'],
    })
    expect(trackersOf(one)).toEqual(['content'])
    expect(trackersOf(many)).toEqual(['content', 'plan'])
  })
})
