#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { agentManifestSchema } from './manifest.js'
import {
  agentLogos,
  buildCatalog,
  bundleAt,
  tagOf,
  unbumped,
  unreleased,
  validateRepo,
} from './repo.js'
import { renderSite } from './site.js'

const USAGE = `agent-spec <command> [options]

  validate [--base <ref>]    Check every agent; with --base, also that changed agents bumped VERSION
  unreleased                 Print "<id> <version>" for agents whose VERSION has no release tag
  bundle <tag>               Print one released version as JSON
  catalog --out <dir>        Write catalog.json and index.html from every release tag
  schema --out <file>        Write the JSON Schema for agent.yaml

Options: --root <dir> (default: the current directory), --repo <owner/name>`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    root: { type: 'string', default: '.' },
    base: { type: 'string' },
    out: { type: 'string' },
    repo: {
      type: 'string',
      default: process.env.GITHUB_REPOSITORY ?? 'gdgsrilanka/community-agents',
    },
  },
})
const root = resolve(values.root)
const [command, arg] = positionals

function write(file: string, text: string) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
  console.log(`Wrote ${file}`)
}

switch (command) {
  case 'validate': {
    const agents = validateRepo(root)
    const problems = agents.flatMap((a) => a.problems)
    if (values.base) problems.push(...unbumped(root, values.base))
    for (const a of agents)
      if (!a.problems.length) console.log(`✓ ${a.id} ${a.manifest!.version}`)
    if (problems.length) {
      for (const p of problems) console.error(`✗ ${p}`)
      process.exit(1)
    }
    console.log(`${agents.length} agent${agents.length === 1 ? '' : 's'} OK`)
    break
  }
  case 'unreleased':
    for (const a of unreleased(root)) {
      if (a.problems.length) {
        console.error(
          `${a.id} ${a.version} can't be released:\n${a.problems.join('\n')}`,
        )
        process.exit(1)
      }
      console.log(`${a.id} ${a.version} ${tagOf(a.id, a.version)}`)
    }
    break
  case 'bundle': {
    if (!arg) throw new Error('bundle needs a tag, e.g. sashi-me-1.0.0')
    const id = arg.replace(/-\d+\.\d+\.\d+$/, '')
    console.log(JSON.stringify(bundleAt(root, arg, id), null, 2))
    break
  }
  case 'catalog': {
    if (!values.out) throw new Error('catalog needs --out <dir>')
    const catalog = buildCatalog(root, values.repo)
    write(
      join(values.out, 'catalog.json'),
      `${JSON.stringify(catalog, null, 2)}\n`,
    )
    for (const file of renderSite(catalog, agentLogos(root)))
      write(join(values.out, file.path), file.content)
    break
  }
  case 'schema': {
    if (!values.out) throw new Error('schema needs --out <file>')
    const schema = z.toJSONSchema(agentManifestSchema, { io: 'input' })
    write(values.out, `${JSON.stringify(schema, null, 2)}\n`)
    break
  }
  default:
    console.error(USAGE)
    process.exit(command ? 1 : 0)
}
