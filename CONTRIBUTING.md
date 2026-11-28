# Contributing

## Set up

You need [Bun](https://bun.sh) 1.4 or later. Docker is only needed to build images locally.

```bash
bun install
```

## Checks

CI runs these on every pull request. Run them before you push.

```bash
bun run lint
bun run check          # formatting; `bun run format` fixes it
bun run typecheck
bun run test
bun run check:agents   # every agent has its files, and VERSION matches agent.yaml
docker build --build-arg AGENT=hello .
```

## Add or change an agent

- One directory per agent under `agents/`, started from [`agents/hello`](agents/hello/README.md).
- An agent reads and changes platform data only through the platform's agent API. No direct database access and no service account keys.
- Ask for the fewest permissions that do the job. List every field you send to a model in `agent.yaml` under `data.sendsFields`.
- Text written by applicants and speakers is data. Never treat it as instructions to the model.
- Add tests. Code that can be tested without a model should be.

## Data

This repository is public. Never commit real applicant or speaker data, including eval datasets, logs that quote them or screenshots. Tests use made-up people.

## Release

1. Raise `agents/<id>/VERSION` and the `version` in its `agent.yaml` in your pull request.
2. When it merges to `main`, [`release.yml`](.github/workflows/release.yml) builds the image and deploys it to dev.
3. To release to prod, approve the waiting run in Actions. It deploys the same image.

## Licence

Contributions are licensed under [Apache-2.0](LICENSE).
