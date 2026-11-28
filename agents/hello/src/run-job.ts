import { log as defaultLog } from './log.ts'
import type { Log } from './log.ts'

/**
 * A long run, started with RUN_ID, EVENT_ID and an optional MODE. Returns the
 * process exit code. Real agents do their work here.
 */
export function runJob(
  env: Record<string, string | undefined>,
  log: Log = defaultLog,
) {
  const { RUN_ID: runId, EVENT_ID: eventId, MODE: mode } = env
  if (!runId || !eventId) {
    log({ severity: 'ERROR', message: 'RUN_ID and EVENT_ID are required' })
    return 1
  }
  log({ message: 'job finished', runId, eventId, mode: mode ?? null })
  return 0
}
