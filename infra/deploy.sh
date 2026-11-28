#!/usr/bin/env bash
# Deploys one agent's image to Cloud Run: its service, and its job if it has one.
#   APP_URL=<dashboard address> infra/deploy.sh <agent> <dev|prod> <image>
# APP_URL is the dashboard the agent works for, in that environment. DRY_RUN=1
# prints the commands instead.
set -euo pipefail

usage='usage: deploy.sh <agent> <dev|prod> <image>'
agent=${1:?$usage}
env=${2:?$usage}
image=${3:?$usage}

project=gdg-sri-lanka-community
region=asia-southeast1
if [[ $env != dev && $env != prod ]]; then
  echo "$usage" >&2
  exit 1
fi
# No trailing slash or comma: agents append paths, and gcloud splits on commas.
if [[ ! ${APP_URL:-} =~ ^https://[^,[:space:]]*[^/,[:space:]]$ ]]; then
  echo "Set APP_URL to the $env dashboard's https:// address, with no trailing slash." >&2
  exit 1
fi

root=$(cd "$(dirname "$0")/.." && pwd)
if [[ ! -f $root/agents/$agent/src/server.ts ]]; then
  echo "No agent called '$agent' in agents/." >&2
  exit 1
fi

run() {
  if [[ -n ${DRY_RUN:-} ]]; then
    printf '%q ' "$@" && echo
  else
    "$@"
  fi
}

common=(
  --project "$project"
  --region "$region"
  --image "$image"
  --service-account "agent-$agent-$env@$project.iam.gserviceaccount.com"
  --set-env-vars "APP_URL=$APP_URL,GOOGLE_CLOUD_PROJECT=$project"
  --command node
  --quiet
)

# Private: only service accounts granted Cloud Run Invoker can call it.
run gcloud run deploy "$agent-$env" "${common[@]}" \
  --args dist/server.js \
  --no-allow-unauthenticated \
  --max-instances 2

if [[ -f $root/agents/$agent/src/job.ts ]]; then
  # No retries: running a job again is a new run.
  run gcloud run jobs deploy "$agent-job-$env" "${common[@]}" \
    --args dist/job.js \
    --tasks 1 \
    --max-retries 0 \
    --task-timeout 60m
fi
