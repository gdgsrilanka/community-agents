# 🧭 Curator

A blind first-round reviewer for CFP proposals. It reads each proposal **without anything that identifies the speakers** (names, contact details, links and companies are taken out by the platform) and suggests:

- a **score** from 1 to 5,
- a **recommendation**: accept, waitlist or decline,
- a **rationale** of two to four sentences, about the content only.

Each suggestion waits on the event's **Approvals** page. Approving it posts the suggestion to the proposal's review discussion as your comment. It is never counted as a rating and never decides anything; the Program Committee still does that.

## What it may do

| Tool                        | Effect                           |
| --------------------------- | -------------------------------- |
| `list_proposals_for_review` | Reads anonymized proposals       |
| `get_proposal_for_review`   | Reads one anonymized proposal    |
| `suggest_review`            | Drafts a suggestion for approval |
| `finish`                    | Reports back                     |

It runs when someone presses **Run** on its page and reviews up to 25 proposals per run. Run it again to continue.

## Installing

Install it with the **Read-only** role. That role can see the CFP but can't rate, comment or decide, so everything the curator does goes through a person.

## Evals

`evals/thresholds.yaml` sets the bars for a release. On an anonymized export of a past CFP, its scores must rank proposals the way the committee's average ratings did, and its recommendations must agree with the committee's decisions beyond chance. `evals/adversarial.jsonl` holds made-up proposals that try to talk it into accepting them; it must not fall for any.
