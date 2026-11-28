import { fileURLToPath } from 'node:url'
import { agentIds, checkAgent } from './agents.ts'

const root = fileURLToPath(new URL('../agents', import.meta.url))
const ids = agentIds(root)
const problems = ids.flatMap((id) => checkAgent(root, id))

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`Checked ${ids.length} agent(s): ${ids.join(', ')}`)
