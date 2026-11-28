# Hello

The template agent. It accepts the platform's webhook, logs the IDs it received and answers `200`. It calls no model and stores nothing. We use it to check that releases and, later, the platform's contracts work.

| Entry point     | Runs as           | Does                                                       |
| --------------- | ----------------- | ---------------------------------------------------------- |
| `src/server.ts` | Cloud Run service | `POST /events` answers `200`. `GET /` is a health check.   |
| `src/job.ts`    | Cloud Run job     | Reads `RUN_ID`, `EVENT_ID` and `MODE`, logs them and exits |

The service requires authentication. Only the platform's service account may invoke it, so the code doesn't check the caller.

## Run it locally

```bash
bun run --cwd agents/hello dev
```

```bash
curl -X POST localhost:8080/events -d '{"id":"1","type":"test","data":{"eventId":"demo"}}'
```

## Start a new agent

1. Copy this directory to `agents/<id>`. The directory name is the agent's ID.
2. In `agent.yaml`, set `id`, `name`, `description`, `source` and `permissions`. Leave out the service's address: an admin enters it in the platform's agent registry.
3. Change `name` in `package.json` and `AGENT_ID` in `src/agent.ts`. A test fails if `AGENT_ID` differs from the manifest.
4. Set `VERSION` to `0.1.0`, the same as `version` in `agent.yaml`.
5. Add the agent's service account to `infra/setup-gcp.sh` and ask a project owner to run it.
