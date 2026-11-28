import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

// Checks that every agent directory can be released. Full manifest validation
// against the platform's schema comes with the SDK.

// Used in service account names, which are limited to 30 characters:
// agent-<id>-prod.
const ID = /^[a-z][a-z0-9-]{2,18}$/
const VERSION = /^\d+\.\d+\.\d+$/
const DELIVERY_AUTH = ['google-id-token', 'hmac']

export function checkAgent(root: string, id: string): Array<string> {
  const dir = join(root, id)
  const problems: Array<string> = []
  const problem = (text: string) => problems.push(`${id}: ${text}`)
  if (!ID.test(id))
    problem(
      'the directory name must be 3 to 19 lowercase letters, digits or -, starting with a letter',
    )
  for (const file of ['agent.yaml', 'VERSION', 'README.md', 'src/server.ts'])
    if (!existsSync(join(dir, file))) problem(`${file} is missing`)
  if (problems.length) return problems

  const version = readFileSync(join(dir, 'VERSION'), 'utf8').trim()
  if (!VERSION.test(version)) problem('VERSION must look like 1.2.3')

  let manifest: Record<string, any>
  try {
    manifest = parse(readFileSync(join(dir, 'agent.yaml'), 'utf8')) ?? {}
  } catch (e) {
    problem(`agent.yaml is not valid YAML: ${(e as Error).message}`)
    return problems
  }
  if (manifest.apiVersion !== 'agents.gdgsrilanka.org/v1')
    problem('apiVersion must be agents.gdgsrilanka.org/v1')
  if (manifest.id !== id) problem('id in agent.yaml must match the directory')
  if (manifest.version !== version)
    problem('version in agent.yaml must match VERSION')
  if (!Array.isArray(manifest.permissions) || !manifest.permissions.length)
    problem('permissions must list at least one permission')
  if (!DELIVERY_AUTH.includes(manifest.delivery?.auth))
    problem(`delivery.auth must be ${DELIVERY_AUTH.join(' or ')}`)
  if (manifest.delivery?.url || manifest.delivery?.urls)
    problem('delivery must not hold an address; the platform registry does')
  return problems
}

export const agentIds = (root: string) =>
  readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
