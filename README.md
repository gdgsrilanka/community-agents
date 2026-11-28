# community-agents

AI agents for GDG Sri Lanka's community events. Each agent is a separate program that runs on Cloud Run, talks to the events platform through its agent API and suggests changes for people to approve.

**Status:** groundwork. The repository, the release pipeline and the `hello` template agent are here. The platform's agent API, the shared SDK and the first real agents are still to be built.

## Architecture

```mermaid
flowchart LR
  subgraph platform["Events platform"]
    EV["Events: something changed"]
    API["Agent API (MCP)"]
    INBOX["Inbox: a person approves"]
  end
  subgraph repo["Agents from this repository, on Cloud Run"]
    SVC["Service: takes webhooks"]
    JOB["Job: long runs"]
  end
  LLM["Gemini on Vertex AI"]

  EV -- "webhook with IDs only" --> SVC
  SVC -- "starts" --> JOB
  SVC -- "reads and writes as the agent" --> API
  JOB --> API
  SVC --> LLM
  JOB --> LLM
  API -- "suggestions" --> INBOX
```

- An agent has its own identity and only the permissions an organizer grants it.
- Anything that emails someone or decides something about them waits for a person.
- Dev and prod are separate services with separate service accounts.

## Agents

| Agent                 | What it does                                         |
| --------------------- | ---------------------------------------------------- |
| [hello](agents/hello) | Template. Answers webhooks and logs what it received |

## Layout

```
agents/<id>/     agent.yaml, VERSION, README.md, src/, test/
scripts/         checks that run in CI
infra/           Google Cloud setup and deploy scripts
Dockerfile       builds one agent: --build-arg AGENT=<id>
```

## Get started

```bash
bun install
```

```bash
bun run test
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the checks, adding an agent and releasing one.

## Licence

[Apache-2.0](LICENSE)
