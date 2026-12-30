# Loop

**Send a video. Get an answer.** Loop records your screen or camera like Loom does, but a video with a question stays open until people reply.

## What it does

- **Questions inside the video.** Pin one to a moment: approve, pick one, or write back. Playback pauses there. You see who answered, then close the loop with a decision every viewer can read.
- **Private things come off the tape.** Draw a solid cover while recording and the last 5 seconds are erased too. Cover, silence or trim afterwards. The file is really re-made and the old one deleted.
- **Recordings survive.** Video uploads in small pieces while you record. Unsent pieces are kept in the browser, so a crash or lost connection can be recovered.
- **A separate link per person,** with a password, end date, view limit, name request, comment and download rules. Turning a link off also stops a video that is already playing.
- **New take, same link.** Record again and links you already sent play the new version.
- **Ask for a video.** Someone without an account can record one for you.
- **Ready-made starts** for a creator draft, a sales call, a hiring task or a ship check. Each brings a title, questions you pin with one click while recording, and a request you can send.
- Also: pause, camera bubble, floating controls, chapters, comments, replies, reactions, speed, skip silences, captions and transcript search (Chrome's speech service, off by default), viewer insights, folders, workspaces and roles, embeds, downloads, copy everything as text.

## How it works

| Part | Choice | Why |
|---|---|---|
| Recording | WebCodecs through Mediabunny, drawn on a canvas | Covers replace pixels before encoding, so hidden things are never in the file |
| File format | WebM written front to back | Only the first piece ever changes, so every other piece is final once uploaded |
| Upload | Pieces of up to 3.5 MB, signed upload key, copy in IndexedDB | Works within serverless limits and survives a crash |
| Playback | The server joins the pieces and answers byte ranges of at most 4 MB | Permission is checked again on every range, so turning off a link works mid-video |
| Database connection | One query at a time per connection | Supabase's pooler stalled when several were sent together: 6 of 10 hung in a test, then 0 of 350 after the change |
| Data | Postgres in a private schema, private storage bucket | The browser never talks to the database or storage directly |

`server/access.ts` holds the permission rules, `server/api.ts` the API, `lib/recorder.ts` and `lib/uploader.ts` the recording, `lib/edit.ts` the permanent edits.

## Run it

```
npm install
cp .env.example .env.local     # locally: DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres and a random APP_SECRET
./scripts/restart-local.sh     # starts a local database, builds, and opens port 3000
```

Tests: `node --env-file=.env.local tests/access.mjs` (tries to break the permissions), `node tests/e2e.mjs` (the whole journey, including a crash), `node tests/features.mjs`, and `node tests/stall.mjs` (the video request hangs).

## Known limits

- No password reset by email and no AI summaries.
- Emails are not verified, so access is never granted by email address, only by links and workspace membership.
- A cover drawn late is erased from the stored video before anyone can open it, but those seconds had already been uploaded to private storage. Guests answering a video request get live covers only, without the 5-second erase.
- Each person can store 250 MB. Recording needs a current Chrome or Edge on a computer; other browsers are untested.

The session logs in `.claude-logs/` show how this was built with Claude Code.
