import { runJob } from './run-job.ts'

// The Cloud Run job entry point.
process.exitCode = runJob(process.env)
