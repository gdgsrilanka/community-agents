# 🍣 S.A.S.H.I. – M.E.

**Speaker Assistant & Scheduling Hub Intelligence – Management Engine.** Say it fast: sashimi.

SASHI is an AI teammate on a Speaker Hunting workstream. Add it to an outreach workstream, assign it invitees, and it works through them every day:

- **Follows up** with invitees whose follow-up date has passed or who haven't moved in a week. If they have an email address it drafts an email; if not (many are invited on LinkedIn) it writes a message for a person to send.
- **Keeps the tracker current.** It sets the next follow-up date, adds a dated note, and moves a stage when the notes show the invitee already answered. It never marks anyone declined or moves anyone out of confirmed.
- **Creates speaker placeholders** for confirmed invitees: a speaker profile and a session ("Name: TBD", or the panel's shared session), then drafts the profile-link email.
- **Reports** to the workstream leads: what it changed, what waits for their approval, and what needs a person.

## What it may do

| Tool                         | Effect                                                          |
| ---------------------------- | --------------------------------------------------------------- |
| `list_items`                 | Reads the tracker                                               |
| `update_item`                | Changes stage, follow-up date and notes on items **it owns**    |
| `create_speaker_placeholder` | Creates a speaker profile and session for a confirmed invitee   |
| `draft_email`                | Drafts an email; **nothing is sent until a person approves it** |
| `suggest_manual_follow_up`   | Writes a message for a person to send                           |
| `finish`                     | Reports back                                                    |

At most 25 tool calls and 8 changes per run. Items owned by people are never changed; SASHI lists the ones that need attention instead.

## Installing

Installed with the **volunteer** role. On the event's Agents page, install SASHI, then add it to the people roster and to the Speaker Hunting workstream. It runs daily and whenever someone presses **Run**.
