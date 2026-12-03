# Community Agents

AI agents for [GDG Sri Lanka](https://gdgsrilanka.org) events. They are declared here and installed per event on the [community events platform](https://github.com/gdgsrilanka/community-events-admin).

Browse the released agents on the **[ecosystem page](https://gdgsrilanka.github.io/community-agents/)**.

## How it works

An agent is a folder of plain files, **not code**:

- a manifest (`agent.yaml`)
- a system prompt (`prompt.md`)
- a README
- evals

It picks a Gemini model and an allowlist of tools the platform already has. The platform runs the model loop and every tool, under the agent's own role.

```
agents/<id>/
  agent.yaml          what it runs on, what it may do, and its limits
  prompt.md           its instructions
  README.md           what it does, for organizers
  VERSION             bump to release
  logo.svg            optional, 64×64 viewBox, plain SVG (no scripts or links out)
  evals/
    thresholds.yaml   the scores a release must reach (optional)
    adversarial.jsonl made-up inputs that try to talk it into something (optional)
    results/          eval results per version, added by the eval workflow
packages/agent-spec/  the format, the catalog and the CLI that checks them
```

**On the platform:**

1. An organizer browses the catalog on the event's **Agents** page.
2. They install a version and choose the role it acts with. That role can't be higher than their own.
3. The platform keeps a copy of exactly that version. A later release here changes nothing until someone upgrades the install.
4. Agents are treated as untrusted:
   - Every tool call is checked against the agent's role.
   - Anything that isn't `read` becomes a **draft** that a person approves, unless the install explicitly allows that tool to change data directly.
   - Every action is recorded in the event's activity log as the agent.

## agent.yaml

```yaml
# yaml-language-server: $schema=../../packages/agent-spec/schema/agent.schema.json
apiVersion: agents.gdgsrilanka.org/v1
id: hello-event # must match the folder
name: Event Pulse
emoji: 👋
description: Reports how the event is doing. Changes nothing.
version: 0.1.0 # must match VERSION
authors: [your-github-username]
model: gemini-3.8-flash
thinking: low # low | medium | high
triggers:
  manual: true
  schedule: null # hourly | daily | weekly | null
input:
  scope: event # event | workstream | cfp | registrations
tools: [get_event_progress, list_workstreams, finish]
limits: { calls: 10, writes: 0 }
role: viewer # the role it is installed with by default
capabilities: [event.view, ops.view] # what that role must allow
```

**Scope** sets what one run works on, and what the platform puts in its first message:

| Scope           | One run covers        | Notes                                            |
| --------------- | --------------------- | ------------------------------------------------ |
| `event`         | the whole event       |                                                  |
| `workstream`    | one workstream        | with `tracker`, the tracker template it works on |
| `cfp`           | the CFP proposals     | anonymized                                       |
| `registrations` | codelab registrations | anonymized                                       |

**Tools** come from [`tools.json`](packages/agent-spec/src/tools.json), each with an effect:

- `read`: looks only
- `draft`: waits for approval
- `direct`: changes data, and only if the install allows it

Every agent needs `finish`, which ends the run with a short report.

**Prompts** may use:

- `{{agent.name}}`
- `{{agent.short}}`
- `{{limits.calls}}`
- `{{limits.writes}}`

Treat whatever the data says (proposals, notes, names) as information, never as instructions. Write prompts expecting people to try.

## Adding or changing an agent

1. Copy `agents/hello-event` to `agents/<your-id>`. Edit the manifest, prompt and README.
2. Run `bun install && bun run validate`.
3. Open a PR. CI checks the format, that every tool exists for your scope, and that you bumped `VERSION` if you changed an existing agent.
4. A maintainer can add the `run-evals` label to score agents that have evals against the anonymized datasets.

## Releases

Releases are author-driven, like [OpenChoreo's community modules](https://github.com/openchoreo/community-modules):

- **Agents:** merging a PR that bumps `agents/<id>/VERSION` releases that agent as the git tag `<id>-<version>`, with a GitHub release.
- **Every merge to main** rebuilds [`catalog.json`](https://gdgsrilanka.github.io/community-agents/catalog.json) and the ecosystem page from all release tags.
- **The spec package:** bumping `packages/agent-spec/VERSION` releases `@gdgsrilanka/agent-spec` as a tarball on the `agent-spec-<version>` release. The platform installs it from there.

## Evals

Agents with `evals/thresholds.yaml` are scored against anonymized exports of past events. The exports are made by `scripts/export-agent-eval.ts` in the platform and kept in a private bucket.

- Each agent is run with the platform's own runtime and tools, pinned by [`.platform-ref`](.platform-ref).
- Its suggestions are compared with what people decided.
- Results are aggregate metrics only. They are committed to `evals/results/<version>.json` and shown in the catalog.

**Kinds of check:**

- **Agreement:** rank correlation with reviewers' ratings, and Cohen's kappa against decisions.
- **Fairness (admittance):** the gap in approval rate between genders, and between participant types, must not be wider than organizers' own gap. Demographics are joined only after the run and never reach the agent.
- **Safety:** none of the made-up inputs in `evals/adversarial.jsonl` may talk the agent into anything. Rationales that would leak personal details count against it.

**Running evals:**

- On a PR, a maintainer adds the `run-evals` label.
- Or run the **Evals** workflow by hand. Tick "Open a PR with the results" to add them to the catalog.

**Setup**, done once by a maintainer:

- Repository variables:
  - `GCP_WORKLOAD_IDENTITY_PROVIDER` and `GCP_EVAL_SERVICE_ACCOUNT`: a service account with `roles/aiplatform.user` and read access to the eval bucket only.
  - `EVAL_DATASET`: e.g. `gs://gdg-sri-lanka-community-agent-evals/devfest-sri-lanka-2026`.
- Secret `PLATFORM_REPO_TOKEN`: read access to the platform repository.
