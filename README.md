# Pinnacle

Live at [climbpinnacle.org](https://climbpinnacle.org).

Pinnacle is a site I made for learning to code by actually writing it instead of watching videos. You climb Olympus one topic at a time, the gods' trials open up as you go, and each part of the course ends with a fight against a monster from Greek myth.

## How code gets checked

When you submit code it goes to the judge, a small Python server in `judge/`. It runs your code in its own process with limits on CPU time, memory and file size, then checks it against that question's tests. The judge saves the result itself, so the browser can't just say it passed. XP, levels and unlocks are worked out in Postgres too, not in the browser.

## What's in here

- `client/` is the site, React and TypeScript with Framer Motion for the animations
- `judge/` is the Python code runner
- `supabase/functions/` sends the emails for guardian consent and birth date changes
- `supabase/templates/` has the sign in and account emails that Supabase sends
- `tools/python/` has the scripts that build the questions and load them into Supabase. The questions themselves aren't in this repo, since they include the answers and the tests

Supabase handles the database and logins.

## Running it locally

You need your own Supabase project. Put this in `client/.env.local`:

```env
REACT_APP_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
REACT_APP_SUPABASE_ANON_KEY=...
REACT_APP_JUDGE_URL=http://localhost:8080
```

Then start the site:

```bash
cd client
npm install
npm start
```

And the judge, in another terminal:

```bash
SUPABASE_URL=... \
SUPABASE_SERVICE_ROLE_KEY=... \
SUPABASE_ANON_KEY=... \
ALLOWED_ORIGINS=http://localhost:3000 \
python3 judge/server.py
```

## Deploying

The site is on Vercel. The judge runs on Fly.io using the Dockerfile in `judge/`.

## Legal

[Privacy Policy](https://climbpinnacle.org/privacy) · [Terms](https://climbpinnacle.org/terms)

Made by Arnav Jindal.
