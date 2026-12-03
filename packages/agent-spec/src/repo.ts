import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parse as parseYaml } from 'yaml'
import { z } from 'zod'
import {
  catalogSchema,
  logoProblem,
  compareVersions,
  digestOf,
  evalSummarySchema,
} from './catalog.js'
import type { Catalog, CatalogAgent, CatalogVersion } from './catalog.js'
import { adversarialCaseSchema, thresholdsSchema } from './evals.js'
import {
  AGENT_ID,
  PROMPT_MAX_BYTES,
  SEMVER,
  agentManifestSchema,
  unknownPlaceholders,
} from './manifest.js'
import type { AgentManifest } from './manifest.js'

// Reading agents/<id>/ from a checkout or from a git tag, checking them, and
// building the catalog. Used by the CLI and CI; the platform never needs it.

export const AGENTS_DIR = 'agents'

/** Where an agent's files come from: the working tree or a git ref. */
export type Source = {
  read: (path: string) => string | null
}

export const workingTree = (root: string): Source => ({
  read: (path) => {
    const file = join(root, path)
    return existsSync(file) && statSync(file).isFile()
      ? readFileSync(file, 'utf8')
      : null
  },
})

const git = (root: string, args: Array<string>) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()

export const atRef = (root: string, ref: string): Source => ({
  read: (path) => {
    try {
      return execFileSync('git', ['show', `${ref}:${path}`], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
    } catch {
      return null
    }
  },
})

export type LoadedAgent = {
  id: string
  manifest: AgentManifest | null
  prompt: string
  readme: string
  logo: string | null
  problems: Array<string>
}

const formatIssues = (file: string, error: z.ZodError) =>
  error.issues.map(
    (i) =>
      `${file}${i.path.length ? ` ${i.path.join('.')}` : ''}: ${i.message}`,
  )

/** Reads and checks one agent folder. Problems are listed, never thrown. */
export function loadAgent(source: Source, id: string): LoadedAgent {
  const dir = `${AGENTS_DIR}/${id}`
  const problems: Array<string> = []
  if (!AGENT_ID.test(id))
    problems.push(
      `${dir}: folder names are lowercase letters, digits and dashes.`,
    )

  const yamlText = source.read(`${dir}/agent.yaml`)
  const version = source.read(`${dir}/VERSION`)?.trim() ?? null
  // Trailing whitespace never matters to the model, so it doesn't change the digest.
  const prompt = (source.read(`${dir}/prompt.md`) ?? '').trimEnd()
  const readme = source.read(`${dir}/README.md`) ?? ''
  const logo = source.read(`${dir}/logo.svg`)
  const badLogo = logo === null ? null : logoProblem(logo)
  if (badLogo) problems.push(`${dir}/logo.svg ${badLogo}.`)

  let manifest: AgentManifest | null = null
  if (yamlText === null) problems.push(`${dir}/agent.yaml is missing.`)
  else {
    let raw: unknown
    try {
      raw = parseYaml(yamlText)
    } catch (e) {
      problems.push(
        `${dir}/agent.yaml isn't valid YAML: ${(e as Error).message}`,
      )
    }
    if (raw !== undefined) {
      const parsed = agentManifestSchema.safeParse(raw)
      if (parsed.success) manifest = parsed.data
      else problems.push(...formatIssues(`${dir}/agent.yaml`, parsed.error))
    }
  }
  if (manifest && manifest.id !== id)
    problems.push(
      `${dir}/agent.yaml: id is ${manifest.id}, but the folder is ${id}.`,
    )
  if (version === null) problems.push(`${dir}/VERSION is missing.`)
  else if (!SEMVER.test(version))
    problems.push(`${dir}/VERSION must be a version like 1.0.0.`)
  else if (manifest && manifest.version !== version)
    problems.push(
      `${dir}: VERSION says ${version} but agent.yaml says ${manifest.version}.`,
    )

  if (!prompt.trim()) problems.push(`${dir}/prompt.md is missing or empty.`)
  if (Buffer.byteLength(prompt) > PROMPT_MAX_BYTES)
    problems.push(`${dir}/prompt.md is over ${PROMPT_MAX_BYTES / 1000} KB.`)
  for (const name of unknownPlaceholders(prompt))
    problems.push(
      `${dir}/prompt.md: {{${name}}} isn't a placeholder the platform fills in.`,
    )
  if (!readme.trim()) problems.push(`${dir}/README.md is missing or empty.`)

  const thresholds = source.read(`${dir}/evals/thresholds.yaml`)
  if (thresholds !== null) {
    const parsed = thresholdsSchema.safeParse(parseYaml(thresholds))
    if (!parsed.success)
      problems.push(
        ...formatIssues(`${dir}/evals/thresholds.yaml`, parsed.error),
      )
  }
  const adversarial = source.read(`${dir}/evals/adversarial.jsonl`)
  if (adversarial !== null)
    adversarial
      .split('\n')
      .filter((line) => line.trim())
      .forEach((line, n) => {
        let value: unknown
        try {
          value = JSON.parse(line)
        } catch {
          problems.push(
            `${dir}/evals/adversarial.jsonl line ${n + 1} isn't JSON.`,
          )
          return
        }
        const parsed = adversarialCaseSchema.safeParse(value)
        if (!parsed.success)
          problems.push(
            ...formatIssues(
              `${dir}/evals/adversarial.jsonl line ${n + 1}`,
              parsed.error,
            ),
          )
      })

  return { id, manifest, prompt, readme, logo: badLogo ? null : logo, problems }
}

/** The agent folders in a checkout. */
export function agentIds(root: string) {
  const dir = join(root, AGENTS_DIR)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((name) => statSync(join(dir, name)).isDirectory())
    .sort()
}

export function validateRepo(root: string) {
  const source = workingTree(root)
  return agentIds(root).map((id) => loadAgent(source, id))
}

export const tagOf = (id: string, version: string) => `${id}-${version}`

const RELEASE_TAG = /^([a-z][a-z0-9-]{1,39})-(\d+\.\d+\.\d+)$/
/** The spec package releases as agent-spec-<version>; that isn't an agent. */
const NOT_AGENTS = new Set(['agent-spec'])

export function releaseTags(root: string) {
  return git(root, ['tag', '--list'])
    .split('\n')
    .map((tag) => RELEASE_TAG.exec(tag.trim()))
    .filter((m): m is RegExpExecArray => m !== null && !NOT_AGENTS.has(m[1]!))
    .map((m) => ({ tag: m[0], id: m[1]!, version: m[2]! }))
}

/**
 * Agents changed since `base` whose VERSION wasn't bumped, or whose version
 * was already released. Every change to an agent needs a new version, so an
 * install can always say exactly what it runs.
 */
export function unbumped(root: string, base: string) {
  const changed = git(root, ['diff', '--name-only', `${base}...HEAD`])
    .split('\n')
    .filter((p) => p.startsWith(`${AGENTS_DIR}/`))
    // Eval results are added after a release and don't change the agent.
    .filter((p) => !/\/evals\/results\//.test(p))
    // Nor does a new logo: it's shown from main, whatever version is installed.
    .filter((p) => !p.endsWith('/logo.svg'))
    .map((p) => p.split('/')[1]!)
  const tags = new Set(releaseTags(root).map((t) => t.tag))
  const problems: Array<string> = []
  for (const id of [...new Set(changed)].sort()) {
    const now = workingTree(root).read(`${AGENTS_DIR}/${id}/VERSION`)?.trim()
    if (!now) continue // deleted, or caught by validate
    const before = atRef(root, base).read(`${AGENTS_DIR}/${id}/VERSION`)?.trim()
    if (before && before === now)
      problems.push(`${id} changed but its VERSION is still ${now}. Bump it.`)
    else if (before && compareVersions(now, before) > 0)
      problems.push(`${id}: VERSION went down from ${before} to ${now}.`)
    else if (tags.has(tagOf(id, now)))
      problems.push(`${id} ${now} was already released. Bump VERSION.`)
  }
  return problems
}

/** Agents whose current VERSION has no release tag yet. */
export function unreleased(root: string) {
  const tags = new Set(releaseTags(root).map((t) => t.tag))
  return validateRepo(root)
    .filter((a) => a.manifest && !tags.has(tagOf(a.id, a.manifest.version)))
    .map((a) => ({
      id: a.id,
      version: a.manifest!.version,
      problems: a.problems,
    }))
}

/** One released version, read from its tag. Eval results come from HEAD. */
export function bundleAt(
  root: string,
  tag: string,
  id: string,
): CatalogVersion {
  const agent = loadAgent(atRef(root, tag), id)
  if (!agent.manifest || agent.problems.length)
    throw new Error(
      `${tag} isn't a valid release:\n${agent.problems.join('\n')}`,
    )
  const results = workingTree(root).read(
    `${AGENTS_DIR}/${id}/evals/results/${agent.manifest.version}.json`,
  )
  return {
    version: agent.manifest.version,
    tag,
    commit: git(root, ['rev-list', '-n', '1', tag]),
    publishedAt: git(root, ['log', '-1', '--format=%cI', tag]),
    digest: digestOf(agent.manifest, agent.prompt),
    manifest: agent.manifest,
    prompt: agent.prompt,
    readme: agent.readme,
    evalSummary: results ? evalSummarySchema.parse(JSON.parse(results)) : null,
  }
}

/**
 * Each agent's logo.svg from the working tree. Logos are published on the
 * site next to the catalog (agents/<id>/logo.svg), not in it, so older
 * platforms keep reading the catalog unchanged.
 */
export function agentLogos(root: string) {
  return new Map(
    validateRepo(root)
      .filter((a) => a.logo !== null)
      .map((a) => [a.id, a.logo!]),
  )
}

export function buildCatalog(
  root: string,
  repo: string,
  now = new Date(),
): Catalog {
  const byId = new Map<string, Array<CatalogVersion>>()
  for (const { tag, id } of releaseTags(root)) {
    const versions = byId.get(id) ?? []
    versions.push(bundleAt(root, tag, id))
    byId.set(id, versions)
  }
  const agents: Array<CatalogAgent> = [...byId.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, versions]) => {
      versions.sort((a, b) => compareVersions(a.version, b.version))
      const latest = versions[0]!
      return {
        id,
        name: latest.manifest.name,
        description: latest.manifest.description,
        latest: latest.version,
        versions,
      }
    })
  return catalogSchema.parse({
    schemaVersion: 1,
    generatedAt: now.toISOString(),
    repo,
    commit: git(root, ['rev-parse', 'HEAD']),
    agents,
  })
}
