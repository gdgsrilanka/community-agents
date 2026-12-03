import { createHash } from 'node:crypto'
import { z } from 'zod'
import {
  AGENT_ID,
  PROMPT_MAX_BYTES,
  SEMVER,
  agentManifestSchema,
} from './manifest.js'
import type { AgentManifest } from './manifest.js'

// catalog.json: every released version of every agent, published to GitHub
// Pages. The platform fetches it, checks each version against its digest and
// keeps a copy of what an event installs, so a later change here never
// changes a running agent by itself.

export const CATALOG_SCHEMA_VERSION = 1

export const LOGO_MAX_BYTES = 20_000

/**
 * Why an SVG can't be a logo, or null. Logos are shown as images, where
 * scripts never run, but they're kept plain anyway: no scripts, event
 * handlers, embedded HTML or links out.
 */
export function logoProblem(svg: string): string | null {
  if (Buffer.byteLength(svg) > LOGO_MAX_BYTES)
    return `is over ${LOGO_MAX_BYTES / 1000} KB`
  if (!/^\s*<svg[\s>]/.test(svg)) return 'must start with <svg'
  if (/<script|<foreignObject|<iframe|<image/i.test(svg))
    return 'may not contain scripts, embedded HTML or images'
  if (/\son[a-z]+\s*=/i.test(svg)) return 'may not contain event handlers'
  if (/(?:href|src)\s*=\s*["'](?!#)/i.test(svg))
    return 'may only link within itself (href="#…")'
  if (/url\(\s*["']?(?!#)/i.test(svg)) return 'may only use url(#…) references'
  return null
}

/** How an agent scored against the anonymized eval datasets. */
export const evalSummarySchema = z.strictObject({
  ranAt: z.iso.datetime(),
  /** <eventId>/<export time>: the dataset folder it ran against. */
  dataset: z.string().min(1),
  model: z.string().min(1),
  items: z.number().int().min(0),
  metrics: z.record(z.string(), z.number()),
  gates: z.array(
    z.strictObject({
      metric: z.string(),
      op: z.enum(['>=', '<=']),
      value: z.number(),
      passed: z.boolean(),
    }),
  ),
  passed: z.boolean(),
})
export type EvalSummary = z.infer<typeof evalSummarySchema>

export const catalogVersionSchema = z.strictObject({
  version: z.string().regex(SEMVER),
  /** The git tag it was released as: <id>-<version>. */
  tag: z.string().min(1),
  commit: z.string().regex(/^[0-9a-f]{40}$/),
  publishedAt: z.iso.datetime({ offset: true }),
  /** sha256 of the canonical JSON of { manifest, prompt }. */
  digest: z.string().regex(/^sha256-[0-9a-f]{64}$/),
  manifest: agentManifestSchema,
  prompt: z.string().min(1).max(PROMPT_MAX_BYTES),
  readme: z.string().max(50_000),
  evalSummary: evalSummarySchema.nullable(),
})
export type CatalogVersion = z.infer<typeof catalogVersionSchema>

export const catalogAgentSchema = z.strictObject({
  id: z.string().regex(AGENT_ID),
  name: z.string(),
  description: z.string(),
  latest: z.string().regex(SEMVER),
  /** Newest first. */
  versions: z.array(catalogVersionSchema).min(1),
})
export type CatalogAgent = z.infer<typeof catalogAgentSchema>

export const catalogSchema = z
  .strictObject({
    schemaVersion: z.literal(CATALOG_SCHEMA_VERSION),
    generatedAt: z.iso.datetime(),
    repo: z.string().min(1),
    commit: z.string().regex(/^[0-9a-f]{40}$/),
    agents: z.array(catalogAgentSchema),
  })
  .superRefine((catalog, ctx) => {
    for (const [i, agent] of catalog.agents.entries()) {
      const bad = (message: string) =>
        ctx.addIssue({ code: 'custom', path: ['agents', i], message })
      if (!agent.versions.some((v) => v.version === agent.latest))
        bad(`${agent.id}: latest ${agent.latest} isn't one of its versions.`)
      for (const v of agent.versions) {
        if (v.manifest.id !== agent.id || v.manifest.version !== v.version)
          bad(
            `${agent.id}@${v.version}: the manifest says ${v.manifest.id}@${v.manifest.version}.`,
          )
        if (v.digest !== digestOf(v.manifest, v.prompt))
          bad(`${agent.id}@${v.version}: the digest doesn't match.`)
      }
    }
  })
export type Catalog = z.infer<typeof catalogSchema>

/** JSON with object keys sorted, so the same content always hashes the same. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value && typeof value === 'object')
    return `{${Object.keys(value)
      .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map(
        (k) =>
          `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`,
      )
      .join(',')}}`
  return JSON.stringify(value)
}

/** What an install pins: the manifest (with defaults filled in) and the prompt. */
export function digestOf(manifest: AgentManifest, prompt: string) {
  return `sha256-${createHash('sha256').update(canonicalJson({ manifest, prompt })).digest('hex')}`
}

/** Highest version first. */
export function compareVersions(a: string, b: string) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pb[i]! - pa[i]!
  return 0
}
