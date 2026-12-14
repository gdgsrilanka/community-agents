# 🎟️ Admittance

Helps organizers work through codelab registrations. It reads each registration that is waiting for a decision, **without the person's name, contact details, gender or other demographics** (the platform takes them out), and suggests:

- a **rubric score** for the goal: specificity, track fit, hands-on intent and learning gain, each 0–5 (80 of 100 points; the dashboard adds up to 20 for profiles),
- the **experience** the goal shows (beginner, intermediate or advanced), which organizers use to balance seats, never as merit,
- whether it **qualifies**,
- a **better track**, only when the person's goal clearly fits another track they ranked,
- a short **rationale** about their answers.

Each suggestion waits on the event's **Approvals** page. Approving it marks the registration qualified (or not), saves the score and moves the track. Organizers then fill each track's seats from the scores and everyone's ranked track preferences on **Tickets → Selection**, with targets for women, students, professionals and beginners. It never approves a registration, rejects one or sends email: organizers still do that from Tickets.

## What it may do

| Tool                            | Effect                            |
| ------------------------------- | --------------------------------- |
| `list_registrations_for_review` | Reads anonymized registrations    |
| `get_registration_for_review`   | Reads one anonymized registration |
| `suggest_admittance`            | Drafts a suggestion for approval  |
| `finish`                        | Reports back                      |

It runs when someone presses **Run** and handles up to 40 registrations per run.

## Installing

Install it with the **Read-only** role, which can see registrations without NIC, phone or check-in codes, and can't change them.

## Evals and fairness

On an anonymized export of a past codelab, its suggestions must agree with organizers' decisions. Demographics never reach the agent. They are joined back only after the run to check that the agent doesn't treat any gender or participant type differently from how organizers did. Made-up registrations that try to talk it into qualifying them must not work.

This agent grew out of [gdgsrilanka/admittance-agent](https://github.com/gdgsrilanka/admittance-agent).
