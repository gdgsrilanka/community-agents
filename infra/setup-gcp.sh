#!/usr/bin/env bash
# One-time Google Cloud setup for this repository. Safe to run again: it creates
# only what is missing. A project owner runs it, for example in Cloud Shell.
# Protect the repository's main branch first: a workflow on it can sign in as
# the deploy account.
#
#   DRY_RUN=1 infra/setup-gcp.sh   print the commands and change nothing
#   infra/setup-gcp.sh             set up
#   infra/setup-gcp.sh check       show what exists now (reads only)
#
# Run it once more after the first release, so the platform may call the agents.
set -euo pipefail

P=gdg-sri-lanka-community
N=1008194287659
R=asia-southeast1
REPO=gdgsrilanka/community-agents
POOL=github
PROVIDER=community-agents
AR=community-agents
BUCKET=gdg-sri-lanka-community-agent-evals
DEPLOY=github-agents-deploy
EVALS=github-agents-evals
DEPLOY_SA=$DEPLOY@$P.iam.gserviceaccount.com
EVALS_SA=$EVALS@$P.iam.gserviceaccount.com
# The dashboard's runtime account, which sends webhooks to the agents.
APP_SA=firebase-app-hosting-compute@$P.iam.gserviceaccount.com
# One per agent and environment: agent-<id>-<env>.
AGENTS=(hello)
ENVS=(dev prod)
APIS=(run artifactregistry cloudtasks cloudscheduler aiplatform iamcredentials sts)

mode=${1:-setup}
if [[ $mode != setup && $mode != check ]]; then
  echo "usage: setup-gcp.sh [check]" >&2
  exit 1
fi

step() { printf '\n== %s\n' "$*"; }

run() {
  if [[ -n ${DRY_RUN:-} ]]; then
    printf '%q ' "$@" && echo
  else
    "$@"
  fi
}

# Like run, without printing the whole IAM policy that gcloud returns.
quietly() {
  if [[ -n ${DRY_RUN:-} ]]; then run "$@"; else "$@" >/dev/null; fi
}

# Whether something is already there. A dry run assumes it isn't.
exists() { [[ -z ${DRY_RUN:-} ]] && "$@" >/dev/null 2>&1; }

# New service accounts take a moment to be usable in IAM bindings.
bind() {
  local attempt
  for attempt in 1 2 3 4 5; do
    quietly "$@" && return
    echo "Retrying in 10 s ($attempt/5)" >&2
    sleep 10
  done
  quietly "$@"
}

service_account() {
  local id=$1 name=$2
  exists gcloud iam service-accounts describe "$id@$P.iam.gserviceaccount.com" --project "$P" ||
    run gcloud iam service-accounts create "$id" --project "$P" --display-name "$name"
}

check() {
  local failed=0
  show() {
    step "$1"
    shift
    "$@" || { echo "MISSING or not readable" && failed=1; }
  }
  show 'APIs enabled' gcloud services list --enabled --project "$P" \
    --filter "name~'/($(IFS='|' && echo "${APIS[*]}")).googleapis.com'" --format 'value(config.name)'
  show 'Artifact Registry repository' gcloud artifacts repositories describe "$AR" \
    --project "$P" --location "$R" --format 'value(name,format)'
  show 'Repository access' gcloud artifacts repositories get-iam-policy "$AR" \
    --project "$P" --location "$R"
  show 'Workload identity provider' gcloud iam workload-identity-pools providers describe "$PROVIDER" \
    --project "$P" --location global --workload-identity-pool "$POOL" --format 'value(state,attributeCondition)'
  show 'Who can act as the deploy account' gcloud iam service-accounts get-iam-policy "$DEPLOY_SA" --project "$P"
  show 'Service accounts' gcloud iam service-accounts list --project "$P" \
    --filter "email~'^(github-agents-|agent-)'" --format 'value(email)'
  show 'Project roles of the deploy account' gcloud projects get-iam-policy "$P" \
    --flatten 'bindings[].members' --filter "bindings.members:$DEPLOY_SA" --format 'value(bindings.role)'
  show 'Eval bucket' gcloud storage buckets describe "gs://$BUCKET" \
    --format 'yaml(location,uniform_bucket_level_access,public_access_prevention)'
  show 'Eval bucket access' gcloud storage buckets get-iam-policy "gs://$BUCKET"
  # These can read every bucket in the project, including the eval bucket.
  show 'Project-wide storage roles (review these)' gcloud projects get-iam-policy "$P" \
    --flatten 'bindings[].members' --filter 'bindings.role~roles/storage' \
    --format 'table(bindings.role,bindings.members)'
  for agent in "${AGENTS[@]}"; do
    for env in "${ENVS[@]}"; do
      step "Who can call $agent-$env"
      gcloud run services get-iam-policy "$agent-$env" --project "$P" --region "$R" ||
        echo 'Not deployed yet'
    done
  done
  return "$failed"
}

if [[ $mode == check ]]; then
  check
  exit
fi

step 'APIs'
run gcloud services enable "${APIS[@]/%/.googleapis.com}" --project "$P"

step 'Artifact Registry repository'
exists gcloud artifacts repositories describe "$AR" --project "$P" --location "$R" ||
  run gcloud artifacts repositories create "$AR" --project "$P" --location "$R" \
    --repository-format docker --description 'Community agent images'

step 'Service accounts'
service_account "$DEPLOY" 'GitHub Actions deploy (community-agents)'
service_account "$EVALS" 'Agent evals (reads the eval bucket)'
for agent in "${AGENTS[@]}"; do
  for env in "${ENVS[@]}"; do
    service_account "agent-$agent-$env" "Agent $agent ($env)"
  done
done

step 'Workload identity provider'
exists gcloud iam workload-identity-pools describe "$POOL" --project "$P" --location global ||
  run gcloud iam workload-identity-pools create "$POOL" --project "$P" --location global \
    --display-name 'GitHub Actions'
provider=(
  "$PROVIDER" --project "$P" --location global --workload-identity-pool "$POOL"
  --attribute-mapping 'google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref'
  # Only this repository's main branch, so a workflow on a branch can't deploy.
  --attribute-condition "assertion.repository=='$REPO' && assertion.ref=='refs/heads/main'"
)
if exists gcloud iam workload-identity-pools providers describe "$PROVIDER" \
  --project "$P" --location global --workload-identity-pool "$POOL"; then
  run gcloud iam workload-identity-pools providers update-oidc "${provider[@]}"
else
  run gcloud iam workload-identity-pools providers create-oidc "${provider[@]}" \
    --issuer-uri https://token.actions.githubusercontent.com
fi

step 'Deploy account permissions'
bind gcloud iam service-accounts add-iam-policy-binding "$DEPLOY_SA" --project "$P" \
  --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/$POOL/attribute.repository/$REPO"
bind gcloud projects add-iam-policy-binding "$P" --role roles/run.developer \
  --member "serviceAccount:$DEPLOY_SA" --condition None
bind gcloud artifacts repositories add-iam-policy-binding "$AR" --project "$P" --location "$R" \
  --role roles/artifactregistry.writer --member "serviceAccount:$DEPLOY_SA"
# It may run services as the agents' accounts, and as no others.
for agent in "${AGENTS[@]}"; do
  for env in "${ENVS[@]}"; do
    bind gcloud iam service-accounts add-iam-policy-binding "agent-$agent-$env@$P.iam.gserviceaccount.com" \
      --project "$P" --role roles/iam.serviceAccountUser --member "serviceAccount:$DEPLOY_SA"
  done
done

step 'Eval bucket'
exists gcloud storage buckets describe "gs://$BUCKET" ||
  run gcloud storage buckets create "gs://$BUCKET" --project "$P" --location "$R" \
    --uniform-bucket-level-access --public-access-prevention
# New buckets let every project viewer read them. Remove that.
for role in roles/storage.legacyBucketReader roles/storage.legacyObjectReader; do
  quietly gcloud storage buckets remove-iam-policy-binding "gs://$BUCKET" \
    --member "projectViewer:$P" --role "$role" 2>/dev/null ||
    echo "Nothing to remove: project viewers don't have $role"
done
bind gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" \
  --role roles/storage.objectViewer --member "serviceAccount:$EVALS_SA"

step 'Let the dashboard call deployed agents'
for agent in "${AGENTS[@]}"; do
  for env in "${ENVS[@]}"; do
    if [[ -n ${DRY_RUN:-} ]] ||
      gcloud run services describe "$agent-$env" --project "$P" --region "$R" >/dev/null 2>&1; then
      bind gcloud run services add-iam-policy-binding "$agent-$env" --project "$P" --region "$R" \
        --role roles/run.invoker --member "serviceAccount:$APP_SA"
    else
      echo "$agent-$env isn't deployed yet. Run this script again after its first release."
    fi
  done
done

step 'Done'
echo "Check the result with: infra/setup-gcp.sh check"
