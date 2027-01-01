---
session: Loop, main build, 29 December 2026
author: anirudhkailawork-source
project: loop
edited: true, before publishing. This is a selection, not the full session. Cuts inside a message are marked […]. Account setup, colleagues' messages, other projects, hosting details and preparation for the review were left out.
---

# Main build, 29 December 2026

## Claude, 19:27 UTC

[…]

### What I'm building
**Everything people use Loom for:**
- Record your screen, camera and microphone, with a camera bubble
- Get a share link as soon as you stop, because the video uploads while you record
- Library, folders, titles, trimming, comments at exact moments, reactions, view counts and team workspaces

**Extra features that make it yours:**
- **Hide secrets before upload:** draw a box over a password or private data while recording, and it's blurred before the video leaves your browser
- **Safer links:** expiry date, password, allowed viewers, instant cancel and a record of who watched
- **Crash protection:** if the browser closes, you keep what was already uploaded
- **Step markers:** press a key while recording to create chapters
- **Ask for a video:** send someone a link so they can record a reply to you

I'll build recording, sharing and playback first, so there's something real to submit even if time gets short.

[…]

## Anirudh, 19:33 UTC

[…]

real this throughly - think like a visionary engineer with 50+ of software engineering experince and build it

## Claude, 19:33 UTC

Understood: every feature has to really work, and nothing goes in just for show. I'm holding to that and carrying on with the API.

## Anirudh, 19:35 UTC

it has to be innovate and shouldn't just look like a copy

## Claude, 19:39 UTC

The recorder, uploader and editor compile. Now the screens. I'm giving Loop its own look: an open ring that closes as answers arrive, instead of Loom's wall of thumbnails.

## Anirudh, 19:39 UTC

add extremely important features. Understand the working of loom first - study the drawbacks - fix the drawbacks - add extra essentails features

## Claude, 19:39 UTC

Good call. I'll check what real Loom users complain about, so the extra features fix real problems instead of ones I've guessed.

## Anirudh, 19:40 UTC

if you need reference of designs and other elements - take the reference from all the 8x websites - analyze the design - texture - style - font - colors

## Claude, 20:06 UTC

**Loop is built, works on your laptop, and passes all its tests.** It isn't online yet; for that I need Supabase and GitHub from you. Vercel is signed in.

### Tested
- **The whole journey:** record, share, answer a question, close the loop
- **Hiding secrets:** live covers, the 5-second erase, and covering or silencing afterwards
- **Crash recovery:** I closed the browser mid-recording with the internet off, and it recovered 12.0 of about 14.5 seconds
- **Break-in attempts:** strangers, removed teammates, guests and link viewers were all blocked
- **Sharing and teams:** locked links, embeds, new takes, video requests, invites and folders

[…]

## Anirudh, 20:23 UTC

look at all the 8x websites and understand the style, pattern, purpose - the website or the product you make has to make them feel that it is their own product

## Claude, 20:43 UTC

**Loop is online: https://loop-ashen-nine.vercel.app**

You can open it now. I'm still checking one fault.

### Your message: making it feel like 8x's own product
The main 8x sites share the same style, and Loop now follows it:

| 8x pattern | In Loop |
|---|---|
| **One colour per product:** Social blue, Business purple, Hiring orange, Sales teal | **Red**, which none of those four use |
| Huge two-part promise with a glowing last word | "Send a video. Get an **answer.**" |
| 8x.life's figure breaking into pixels | A ring of pixels that **closes when someone answers** |
| Glass menu and pill buttons with a round icon | The same |
| Always about people | "The loop stays open until a person replies" |

**It fits their work too.** Loop now has ready-made starts for a **creator draft, sales call, hiring task and ship check**, each with questions you pin in one click.

I **didn't use the 8x logo**. This is a public site on your own account, so their logo could make it look official without their permission.

### Faults only the live site showed
- **Fixed:** recordings could freeze on "Sending the last pieces".
- **Fixed:** a question could pop up again after it was answered.
- **Still checking:** once, a page took over 30 seconds to load. I think Vercel's server goes to sleep and wakes up with a dead database connection. A fix is ready, and a 12-minute test is running to confirm the cause.

Apart from that one stall, all tests passed on the live site. I've deleted most of my test accounts there and will remove the rest when I finish.

[…]

## Anirudh, 20:50 UTC

what is the unique feature?

## Claude, 20:50 UTC

**A Loop video isn't finished when someone watches it. It's finished when they answer.**

With Loom, you send a video and hope for a reply. With Loop:

1. **You pin a question to an exact moment**, such as "Which hook should open the video?" at 0:42.
2. **The video pauses there** and asks the viewer to approve, choose or write back.
3. **You see who still owes you an answer**, shown as an open ring.
4. **You close the loop with a decision**, and everyone with the video can read it.

**In one sentence:** *"Loom tells you who watched. Loop gets you the answer."*

### The second standout: erasing the past
If a password appears on screen, you draw a box over it and Loop also **erases that spot from the previous 5 seconds**, because people usually notice too late. The video file itself is remade and the old one deleted, so nothing is left underneath.

[…]

## Claude, 21:07 UTC

[…]

### Permissions: "why does it ask for this?"
| Permission | Why | Alternative, and why not |
|---|---|---|
| **Screen** | You can't record a screen without it. The browser lets **you** pick the tab, window or screen | An extension or desktop app does more, but needs an install |
| **Camera and mic** | Asked only after you choose what to record, never when the page opens. Viewers are never asked | Asking upfront is simpler, but feels invasive |
| **Transcript, off by default** | Chrome sends your voice to Google's speech service, so you should decide | Whisper is more accurate, but costs money or needs a big download |

### Product: "why this feature?"
| Choice | Alternative | Why mine, and its cost |
|---|---|---|
| **Question pauses the video** | Comments underneath | Comments are easy to ignore. **Cost:** it interrupts, so there's an "Answer later" button |
| **Solid cover** | Blur | Blurred text can sometimes be recovered. **Cost:** less pretty |
| **Erase the last 5 seconds** | Cover from now on only | People notice too late. Five seconds was my judgement, not research |
| **A link per person** | One public link | You see who watched and can switch off just one. **Cost:** more links to manage |
| **Guests need no account** | Make everyone sign up | Sign-up loses replies. **Cost:** names aren't verified |

### Tech: "why not use…?"
| Choice | Alternative | Why |
|---|---|---|
| **Next.js + Vercel** | Separate frontend and backend | One project, quick to ship |
| **Supabase** | Firebase, AWS | Database and file storage in one place, on a free plan |
| **Record through a canvas** | The browser's simpler `MediaRecorder` | Covers must replace the pixels **before** the video is saved. **Cost:** uses more computer power |
| **Upload while recording** | Upload at the end | A crash loses seconds, not everything |
| **3.5 MB pieces** | One big file | Vercel limits the size of each request |
| **WebM video** | MP4 | Finished pieces never change, which makes recovery possible. **Cost:** MP4 opens in more apps |
| **My own login** | Supabase Auth | No email setup needed. **Cost:** no password reset; for a real launch I'd switch |
| **250 MB per person** | Unlimited | Keeps one person from filling the free storage |

### Design: "why does it look like this?"
- **Red:** the main 8x products each own a colour, and red was free. It's also the colour of recording.
- **Pixel ring:** it shows the idea without words: open means waiting, closed means answered.
- **Huge headline:** it matches 8x's style and explains the product in five seconds.

[…]
