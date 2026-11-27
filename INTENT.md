# Intent

Status: `READY_FOR_REVIEW` (drafted by the chief of staff from Amit's words, 27 Nov 2026; Amit accepts or changes it)
Accepted by: `<Amit>`, `<date>`, `<link>`, revision `<commit SHA>`

The enduring why and what of this repository, in the owner's words. Only the
owner accepts or changes it. Intent does not grant authority; `POLICY.md` does.

## Why

Interns, junior engineers, Ops and test engineers cannot learn a complex
technical process from logs. A GUI that shows what is happening now, and lets
the viewer go "deeper and deeper", makes it easy to learn and easy to demo.
The first workshop (mytestlab123/pentest-gui, six lenses on one pentest
recording) proved the idea works. This repository makes it repeatable.

## What

A **GUI factory**: the final home for our GUI skills, like the video factory
is for films.

- **Story format:** one data format for any process (who did what, when, why).
  It is fixed and versioned.
- **Lenses:** players that show any story: X-ray, Arena, Storybook, Quest,
  Film, Wizard, and new ones. Each lens picks its stack from a short approved
  menu (`STACKS.md`); the stack is flexible, the story format is not.
- **Shared blocks:** framework-free parts (wizard, timeline, X-ray drawer) that
  drop into any app.
- **WOW.md + a skill:** one paste-ready file of rules and a prompt snippet, the
  same text installed as a skill, so any agent anywhere can make a wow GUI.

New topic = a new story file, not new code.

## Who

Interns learning pentest, Ops engineers (for example the Ops Agent change
flows), test engineers, and management demos. Desktop only.

## Success and first demo

- One new story (for example an Ops change) plays in at least 3 lenses with no
  lens code change.
- Every lens passes the gates: offline, 0 console errors, 0 serious
  accessibility issues, nothing sent out.
- A viewer's first reaction is "Oh, wow. This is what I want."

## Phases

| Phase | Outcome | State |
|---|---|---|
| 1 | Research: reusable parts, the story format, what makes a GUI wow | next |
| 2 | Foundation: story format v1, the best lenses moved in, gates, WOW.md + skill | next |
| 3 | Prove it on 3 audiences: pentest interns, Ops, management | later |
| Later | A kit every factory uses for its GUIs | vision |

## Non-goals

- Not a phone or tablet GUI ("Never. Never. Never.").
- Not enterprise-boring UI.
- Not a full game (token cost).
- Not a replacement for pentest-gui: that stays the front end of the pentest
  lab. The two repos improve each other through Issues on each other.
- Nothing is built from scratch when a good, licence-safe open-source part exists.

## Constraints

PERSONAL lab work. Static pages, no backend, sample or recorded data only; a
lens never sends traffic. Claude only for builders; about 5 million tokens per
round. Free tools only. Nothing is deleted from pentest-gui or the pentest lab.

## Owner's words

> "GUI Factory is the final destination where we will build our skills and all other things like video factory."
> "We should not build everything from scratch."
> "This is our USP. If anyone sees this demo, he will be like, 'Oh, wow. This is what I want.'"
> "Pentest GUI is a front end for Pentest Lab. It will still be there… Don't delete anything."
> "Story format… easy for me to remember. But also, we have to consider long-term things."
> Budget: "5 million". Builders: "Claude only". Research: "Research worker first".
