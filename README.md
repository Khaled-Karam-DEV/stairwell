# Stairwell

**A landlord's repairs, on a house with the front taken off. Nothing is fixed until the tenant says so.**

[![A leak drips from flat 3B into 2B until Rosa climbs the stairs and Ines says it's dry](media/preview.webp)](https://github.com/Khaled-Karam-DEV/stairwell/raw/main/media/stairwell-promo.mp4)

**[Try it](https://stairwell-house.vercel.app)**: no account, and the demo stays in your browser.

*Click the picture to download the film (31 seconds, with sound).*

![Stairwell](media/stairwell-cover.png)

## At a glance

| | |
| --- | --- |
| **For** | A landlord with one or two buildings, the tenants, and the people who fix things |
| **The problem** | Repairs get closed, and paid, while the problem is still there |
| **Runs on** | Web, phone and desktop |
| **Built with** | React, TypeScript, Motion, Supabase (PostgreSQL) |
| **Tested** | 60 automated checks, run on every push. [![CI](https://github.com/Khaled-Karam-DEV/stairwell/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Khaled-Karam-DEV/stairwell/actions/workflows/ci.yml) |
| **About** | A personal project, with no client behind it |

## What's in it

- **The house.** Every repair happens in the room it's in. A leak in 3B drips into 2B, where Dev puts up an umbrella. A dead light leaves the tenant with a candle.
- **Tenants tap what's broken.** The bath, the light, the window, the radiator. No forms and no categories.
- **Send someone.** Pick a person, a day, a time and a price. When they arrive, they climb the stairs.
- **Is it dry?** The fixer says it's fixed and the water stops, but the puddle and the toolbox stay until the tenant agrees. If they say no, it opens again.
- **Nobody came?** The landlord calls the visit off and sends someone else.
- **No fix, no fee.** A visit can't be paid before the tenant has said yes, or paid twice.

Left out on purpose: rent, leases and chat.

## Run it

```bash
npm install
npm run dev
```

It starts on an invented house and keeps everything in your browser. Switch between the landlord, a tenant and a fixer at the top.

## Database

Copy `.env.example` to `.env`, add your Supabase address and publishable key, turn on anonymous sign-ins, apply `supabase/migrations`, then run `supabase/seed.sql` in the SQL editor. It answers with the landlord's first link, which works once. The landlord makes one-time links for everyone else, and a spare for themselves in case the phone is lost.

These rules are held by the database itself, not only by the app:

- only the tenant of that flat can say a repair is fixed
- a visit can't be marked paid without that yes
- one visit at a time for each repair, and nobody is sent to two places in the same hour
- a tenant can read only their own flat, and a fixer only the repairs and visits they were sent to
- a landlord can't lose the house by opening someone else's link

## Tests

```bash
npm test             # the rules
npm run test:db      # the real migration, on Postgres in memory
npm run build && npm run preview
npm run test:ui      # in another terminal: Chrome, from 320 to 1440 wide, keyboard, less motion
```

`film/shoot.mjs` films the app one frame at a time, and `film/fps.mjs` measures how smoothly it runs.

## Good to know

- 14 Marlow Row and everyone in it are invented.
- The drawing is a house with eight flats, two on each floor. Other buildings need a new drawing.
- "Paid" is a note that you paid. No money moves through the app.
- A tenant could read the price of a visit to their own flat through the API, though the app doesn't show it.
- It has run on a local Supabase, with separate people signed in at once. It hasn't run on a hosted project, or in Safari or Firefox.
