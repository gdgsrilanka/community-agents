import { AGENT_ID } from './agent.ts'

export type Log = (entry: Record<string, unknown>) => void

/** One JSON object per line, which Cloud Logging reads as structured fields. */
export const log: Log = (entry) =>
  console.log(JSON.stringify({ agentId: AGENT_ID, ...entry }))
