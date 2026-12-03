# 📣 L.Y.A.

**Launch Your Audience.** LYA is the marketing teammate on a marketing workstream: a **Content calendar**, or a **Task plan** such as a PR plan. Each week (or when someone presses **Run**) it:

1. **Reads how registrations are going**: totals, the trend over the last two weeks, which codelab tracks are full or empty, and the mix of students, professionals and genders. It sees counts only, never a person.
2. **Plans social media campaigns** on **YouTube, Facebook, Instagram, TikTok and LinkedIn** to fix what the numbers show. For example, a TikTok and Instagram push when students are few, LinkedIn speaker spotlights for professionals, last calls when sign-ups slow, and RSVP reminders and countdowns once registration closes.
3. **Writes the copy**, ready to post, and proposes each post with its channel and date.

Every post waits on the event's **Approvals** page. Approving it adds the post to the calendar as _Drafting_, with the copy in its notes. LYA never publishes anything and never changes the calendar without a person.

## What it may do

| Tool                       | Effect                                    |
| -------------------------- | ----------------------------------------- |
| `get_registration_stats`   | Reads registration counts                 |
| `get_event`, `get_program` | Reads the event, speakers and sessions    |
| `list_posts`               | Reads the content calendar                |
| `propose_post`             | Drafts a new post for approval            |
| `reschedule_post`          | Drafts a new date for a post for approval |
| `finish`                   | Reports back                              |

At most 30 tool calls and 12 proposals per run.

## Installing

1. On the event's **AI Agents** page, install LYA with the **Read-only** role. That role can see registration numbers and the program but can't change them.
2. On LYA's page, click **Add to** your Content calendar or PR plan workstream.
3. It runs weekly, or click **Run now** with an instruction such as "focus on getting more women to register for the AI track".
