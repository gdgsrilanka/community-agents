import { z } from 'zod'
import tools from './tools.json' with { type: 'json' }

// agent.yaml: everything the platform needs to run an agent, and nothing it
// has to trust. Agents are declarative: they pick a model, a prompt and an
// allowlist of tools the platform already has. No code from this repo runs.

export const API_VERSION = 'agents.gdgsrilanka.org/v1'

/** Bumped when the platform learns something an older one can't run. */
export const PLATFORM_API = 1

/** What one run of the agent works on, and so what its first message holds. */
export const SCOPES = ['event', 'workstream', 'cfp', 'registrations'] as const
export type Scope = (typeof SCOPES)[number]

export const SCHEDULES = ['hourly', 'daily', 'weekly'] as const
export const THINKING = ['low', 'medium', 'high'] as const

/** Kept in step with the platform's src/lib/types.ts; a platform test checks it. */
export const EVENT_ROLES = [
  'organizer',
  'volunteer',
  'checkin',
  'speaker',
  'viewer',
] as const

/** Kept in step with the platform's src/lib/rbac.ts; a platform test checks it. */
export const CAPABILITIES = [
  'event.view',
  'event.edit',
  'members.view',
  'members.manage',
  'cfp.view',
  'cfp.rate',
  'cfp.decide',
  'cfp.inform',
  'ops.view',
  'ops.manage',
  'program.view',
  'program.manage',
  'dashboards.manage',
  'tickets.view',
  'tickets.manage',
  'tickets.checkin',
] as const

/**
 * read: looks only. draft: what it writes waits for a person to approve.
 * direct: changes data straight away, and only if the install allows it.
 */
export const EFFECTS = ['read', 'draft', 'direct'] as const
export type Effect = (typeof EFFECTS)[number]

export type ToolInfo = {
  effect: Effect
  scopes: Array<Scope>
  summary: string
}

/** Every tool the platform offers agents, by name. */
export const TOOLS = tools as Record<string, ToolInfo>

export const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
export const AGENT_ID = /^[a-z][a-z0-9-]{1,39}$/

export const agentManifestSchema = z
  .strictObject({
    apiVersion: z.literal(API_VERSION),
    id: z
      .string()
      .regex(AGENT_ID, 'lowercase letters, digits and dashes')
      .describe('Must match the folder name.'),
    name: z.string().trim().min(1).max(60),
    short: z
      .string()
      .trim()
      .min(1)
      .max(20)
      .optional()
      .describe('A nickname for tight spaces, e.g. "SASHI".'),
    emoji: z.string().max(8).optional(),
    description: z.string().trim().min(1).max(280),
    version: z.string().regex(SEMVER).describe('Must match the VERSION file.'),
    authors: z
      .array(z.string().regex(/^@?[A-Za-z0-9-]+$/))
      .min(1)
      .describe('GitHub usernames.'),
    model: z
      .string()
      .regex(/^gemini-[a-z0-9.-]+$/)
      .describe('A Gemini model on Vertex AI.'),
    thinking: z.enum(THINKING).default('medium'),
    triggers: z
      .strictObject({
        manual: z.boolean().default(true),
        schedule: z.enum(SCHEDULES).nullable().default(null),
      })
      .default({ manual: true, schedule: null }),
    input: z.strictObject({
      scope: z.enum(SCOPES),
      tracker: z
        .union([
          z.string().regex(/^[a-z-]+$/),
          z.array(z.string().regex(/^[a-z-]+$/)).min(1),
        ])
        .optional()
        .describe(
          'workstream scope only: the tracker template it works on, or a list of them.',
        ),
    }),
    tools: z
      .array(z.string())
      .min(1)
      .describe('The platform tools it may call. Must include finish.'),
    limits: z.strictObject({
      calls: z.number().int().min(1).max(60),
      writes: z.number().int().min(0).max(50),
      outputTokens: z.number().int().min(1000).max(32000).default(16000),
    }),
    role: z
      .enum(EVENT_ROLES)
      .describe(
        'The role it is installed with unless the organizer picks another.',
      ),
    capabilities: z
      .array(z.enum(CAPABILITIES))
      .default([])
      .describe('What its role must allow for the agent to work.'),
    platform: z
      .strictObject({ minApi: z.number().int().min(1) })
      .default({ minApi: 1 }),
  })
  .superRefine((m, ctx) => {
    const issue = (path: Array<string | number>, message: string) =>
      ctx.addIssue({ code: 'custom', path, message })
    if (m.input.tracker && m.input.scope !== 'workstream')
      issue(['input', 'tracker'], 'Only workstream agents have a tracker.')
    if (!m.tools.includes('finish'))
      issue(['tools'], 'Every agent needs finish to report back.')
    const seen = new Set<string>()
    m.tools.forEach((name, i) => {
      const tool = TOOLS[name]
      if (seen.has(name)) issue(['tools', i], `${name} is listed twice.`)
      seen.add(name)
      if (!tool)
        issue(['tools', i], `There is no platform tool called ${name}.`)
      else if (!tool.scopes.includes(m.input.scope))
        issue(
          ['tools', i],
          `${name} isn't available to ${m.input.scope} agents (only ${tool.scopes.join(', ')}).`,
        )
    })
    const writes = m.tools.filter((t) => TOOLS[t] && TOOLS[t].effect !== 'read')
    if (writes.length > 0 && m.limits.writes === 0)
      issue(['limits', 'writes'], 'It has write tools but may make no writes.')
    if (new Set(m.capabilities).size !== m.capabilities.length)
      issue(['capabilities'], 'A capability is listed twice.')
  })

export type AgentManifest = z.output<typeof agentManifestSchema>

/** The trackers a workstream agent works on, however the manifest lists them. */
export const trackersOf = (m: {
  input: { tracker?: string | Array<string> }
}) =>
  m.input.tracker === undefined
    ? []
    : Array.isArray(m.input.tracker)
      ? m.input.tracker
      : [m.input.tracker]

/** Words in prompt.md that the platform fills in from the manifest. */
export const PLACEHOLDERS = {
  'agent.name': (m: AgentManifest) => m.name,
  'agent.short': (m: AgentManifest) => m.short ?? m.name,
  'limits.calls': (m: AgentManifest) => String(m.limits.calls),
  'limits.writes': (m: AgentManifest) => String(m.limits.writes),
} as const

const PLACEHOLDER = /\{\{\s*([a-z.]+)\s*\}\}/g

/** Placeholders in a prompt that the platform doesn't know. */
export function unknownPlaceholders(prompt: string) {
  return [...prompt.matchAll(PLACEHOLDER)]
    .map((m) => m[1]!)
    .filter((name) => !Object.hasOwn(PLACEHOLDERS, name))
}

/** The system prompt the model gets: prompt.md with its placeholders filled in. */
export function renderPrompt(manifest: AgentManifest, prompt: string) {
  return prompt
    .replace(PLACEHOLDER, (whole, name: string) =>
      Object.hasOwn(PLACEHOLDERS, name)
        ? PLACEHOLDERS[name as keyof typeof PLACEHOLDERS](manifest)
        : whole,
    )
    .trim()
}

export const PROMPT_MAX_BYTES = 20_000
