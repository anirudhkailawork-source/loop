# Loop

**Send a video. Get an answer.** Loop records your screen or camera like Loom does, but a video with a question stays open until people reply.

**Live app:** https://loop-ashen-nine.vercel.app

![Loop's home page: an example video has stopped at a question and waits for the visitor](docs/home.jpg)

## Why it exists

Sending a video is easy. Finding out whether anyone watched it, and what they decided, is not. So in Loop the question, the answer and the decision live inside the video, and the loop closes only when someone writes the outcome down.

## What it does

- **Questions inside the video.** Pin one to a moment: approve, pick one, or write back. Playback pauses there. You see who answered, then close the loop with a decision every viewer can read.
- **Private things come off the tape.** Draw a solid cover while recording and the last 5 seconds are erased too. Cover, silence or trim afterwards. The file is really re-made and the old one deleted.
- **Recordings survive.** Video uploads in small pieces while you record. Unsent pieces are kept in the browser, so a crash or lost connection can be recovered.
- **A separate link per person,** with a password, end date, view limit, name request, comment and download rules. Turning a link off also stops a video that is already playing.
- **New take, same link.** Record again and links you already sent play the new version.
- **Ask for a video.** Someone without an account can record one for you.
- **Your frame, your way.** Record the whole screen or drag over the part that matters. Put yourself anywhere in the picture, in three sizes, with your room blurred or replaced. The browser does that itself, so your camera picture is not sent to anyone for it.
- **You decide who sees it.** Switch a video between private and public at any time. Private turns off every link to it, older ones too.
- Also: pause, start over, microphone and camera choice, one-tap reactions, floating controls, chapters, comments that surface while the video plays, replies, speed, captions and transcript search (Chrome's speech service, off by default), viewer insights, folders, workspaces and roles, embeds, downloads, copy everything as text.

## How it looks

There is one object in the product: the picture. You name a recording on it, record on it, watch on it and answer on it. Large condensed type is kept for the moments that ask something of you, and those sit alone in violet light. The home page opens on that light in full, violet with a printed grain. The rest of the app is a dark room, so the picture is what gives light: violet for what you can do, lilac for what still waits, forest green for the way in. They are set in one place, at the top of `app/globals.css`.

## How it works

| Part | Choice | Why |
|---|---|---|
| Recording | WebCodecs through Mediabunny, drawn on a canvas | Covers replace pixels before encoding, so hidden things are never in the file |
| Background | MediaPipe's person finder, loaded only when chosen and served by Loop itself | The camera picture stays in the browser |
| File format | WebM written front to back | Only the first piece ever changes, so every other piece is final once uploaded |
| Upload | Pieces of up to 3.5 MB, signed upload key, copy in IndexedDB | Works within serverless limits and survives a crash |
| Playback | The server joins the pieces and answers byte ranges of at most 4 MB | Permission is checked again on every range, so turning off a link works mid-video |
| Database connection | One query at a time per connection | Supabase's pooler stalled when several were sent together: 6 of 10 hung in a test, then 0 of 350 after the change |
| Data | Postgres in a private schema, private storage bucket | The browser never talks to the database or storage directly |

Start reading at `server/access.ts`, which holds every permission rule. `server/api.ts` finds the right route, and `server/routes/` has one file per subject with routes that read like requests: `'POST videos/:id/close'`. `lib/types.ts` says what the API sends, `lib/recorder.ts` and `lib/uploader.ts` do the recording, `lib/edit.ts` the permanent edits.

## Project layout

| Folder | What is in it |
|---|---|
| `app/` | Pages and the API entry point |
| `components/studio` | Recording |
| `components/watch` | The player, its timeline, questions and comments |
| `components/owner` | What the sender sees: answers, links, views, edits |
| `components/library`, `components/landing` | The library and the home page |
| `lib/` | Recording, upload, crash recovery and permanent edits, all in the browser |
| `server/` | Permissions, sign-in, database and storage |
| `server/routes/` | The API, one file per subject |
| `db/` | Database schema |
| `scripts/make-*.mjs` | Draw the example video, the animated tour and the violet light, and film the running app for the home page |
| `tests/` | Unit, permission, account, browser, feature and stalled-video tests |
| `scripts/` | Local setup, migration and deployment |

## Run it

```
npm install
cp .env.example .env.local     # locally: DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres and a random APP_SECRET
./scripts/restart-local.sh     # starts a local database, builds, and opens port 3000
```

## Tests

```
npm run check          # types, lint, formatting and unit tests, in seconds
```

With the app running locally:

```
npm run test:access    # tries to break the permissions
npm run test:browser   # the whole journey in a real browser: a crash, a lost connection, no microphone, every feature
npm run test:asleep    # a database connection that died while the server slept
```

GitHub runs `check` and the permission tests on every push.

## Next

Reminders for people who have not answered, AI summaries of the answers, and a Slack message when a loop closes.

## Known limits

- No password reset by email and no AI summaries.
- Emails are not verified, so access is never granted by email address, only by links and workspace membership.
- A cover drawn late is erased from the stored video before anyone can open it, but those seconds had already been uploaded to private storage. Guests answering a video request get live covers only, without the 5-second erase.
- Each person can store 250 MB. Recording needs a current Chrome or Edge on a computer; other browsers are untested.

## Built with Claude Code

I directed the product and built it with Claude Code. `.claude-logs/` holds selected parts of the build and redesign sessions. Account setup, passwords, keys, email addresses and private messages were left out.
