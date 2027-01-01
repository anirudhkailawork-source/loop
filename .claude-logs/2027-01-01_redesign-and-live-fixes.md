---
session: Loop redesign and live fixes, 31 December 2026 to 1 January 2027
author: anirudhkailawork-source
project: loop
edited: true, before publishing. This is a selection, not the full session. Cuts are marked […]. Colleagues' messages, other projects, hosting details and preparation for the review were left out.
---

# Redesign, 31 December 2026

## Anirudh, 13:29 UTC

Make sure the design matches 8x

## Anirudh, 14:32 UTC

Look at the subtle colors used don't use too much bright colors

## Claude, 14:41 UTC

[…]

My laptop tests had missed both of these:

1. **Saving could get stuck on "One moment".** Two of the first three live tests stopped there. Each upload step now has a time limit and tries again. I've made one live recording since the fix, and it saved in 4 seconds.
2. **Answering very quickly could fail.** Someone who tapped an answer just as the page opened could lose it. The buttons now wait until the page is ready.

[…]

## Anirudh, 14:43 UTC

also put option to signup, he needs a fully production website - not demo website

## Claude, 15:20 UTC

**The look is now final.** From here I only fix bugs, with no more style changes. […]

Your screenshot also helped me catch one flaw: on short laptop screens, the "Record your first video" button was cut off. It now shows on all six screen sizes I checked, including a phone. […]

# Live fixes, 1 January 2027

## Anirudh, 10:12 UTC

[…] Complete loop - top product like 8x

## Claude, 10:53 UTC

[…]

On the live site, recording or saving sometimes froze after a quiet spell, in 2 of 6 tries. It never happened on your laptop. The likely cause is a server connection that dies while the site sleeps. I rebuilt that situation in a test: the old code fails it and the new code passes. Since the fix, 12 of 12 live recordings worked, with the link ready 2 to 5 seconds after stopping.

**What you'll notice**
- **No microphone:** the recording goes on with a short message, instead of an error.
- **Votes:** you can see who chose what, and two unnamed viewers now count as two people.
- **Requests page:** its empty screen matches the rest of the app.
- **Library:** pictures are no longer cropped.

[…]

- **Structure:** the 978-line API file is now 7 small files, one per subject.
- **Clean-up:** I removed every loose type and some unused code.

[…]

- **Tests:** all 128 local checks passed before the connection fix. After it, I re-ran the permission tests and quick checks, and they passed.

[…]

## Claude, 10:58 UTC

[…] The full journey on the live site passed all 19 checks: record, cover, ask, share, answer, comment, decide, trim, turn a link off, and fit a phone screen. The one error it logged (410) is the turned-off link being refused, as it should be.

- **Recording:** 16 out of 16 live recordings worked after the fix, including after pauses of 45 seconds or more.
- **An earlier run stopped partway:** it hit my 110-second limit while other tests were running beside it. With more time, it finished in about 75 seconds.
- **Code:** it's all pushed, and GitHub's automatic checks are green.
- **Not tested:** Safari, Firefox, and a real screen and microphone. […]
