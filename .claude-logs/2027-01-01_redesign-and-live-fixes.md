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

# Evening redesign, 1 January 2027

## Anirudh, 14:46 UTC

home page is too good, but next pages aren't up to the mark/ professional

## Claude, 14:50 UTC

**The inner pages now match the home page.** You were right: the home page was a dark, lit room, but every page after it was cream and white. […]

## Claude, 15:19 UTC

[…]

**Two problems came up while publishing, both fixed:**
- **Recording could get stuck at the start:** this happened when sharing a large screen on a slow laptop. The app was taking in a picture much bigger than the one it saves. It now starts in about 3 seconds, including the countdown.
- **The GitHub check failed once:** the cause was the test setup, not the app. I fixed it, and it now passes.

[…]

## Anirudh, 15:21 UTC

take this website as referene

https://the8x.com/

## Claude, 15:24 UTC

[…]

The ring is our own idea: it's the Loop logo closing, and it explains the product without extra words. The logo, photos and wording of 8x are not used.

**Checked so far:**
- Scrolling runs at a smooth 60 frames a second at computer and phone screen sizes.
- The record button shows without scrolling at all six screen sizes I tested.
- If a browser can't play the scroll effect, the three lines and the closed ring simply show as a still picture.

[…]

## Anirudh, 15:31 UTC

[…] this region of my video looks AI slop, i want professional video

## Claude, 15:46 UTC

**I replaced that whole region with a professional product video.** […]

- It's **one real recording** made in the app, followed from start to finish. The people and the lamp shop are made up.
- It plays by itself when you scroll to it and pauses when you leave. Visitors can click a chapter to jump to it.
- It only downloads when someone reaches it, so it doesn't slow down the top of the page.

[…]

## Anirudh, 15:54 UTC

Their is a textured gradient

## Anirudh, 16:01 UTC

it has to be textured

## Anirudh, 16:08 UTC

The background color and the images color aren't a perfect combination

## Anirudh, 16:12 UTC

Make the home page grainy

## Claude, 16:22 UTC

The grainy home page is ready on your laptop, and every test passes. […]

- **Grain:** it now covers the whole home page and is about twice as strong as on the8x.com. I kept it lighter on the cream section and over the film, because full strength made the cream look dirty.
- **Colours:** the lamp picture clashed with the violet, so I redrew it in the page's own colours: cream, violet and near-black. The film and the picture people see when you share the link now match too.
- **Small fixes:** on tablets the ring no longer runs through the text. On very tall or large screens the violet now fades out cleanly.
- **Speed:** scrolling is still smooth at computer and phone sizes. I tested in Chrome only, not Safari or Firefox.

[…]

## Anirudh, later that evening

imperfect design

## Claude

You were right: that ring ran through the words and was chopped off at the edges. […]

- **Question screen:** the ring is gone. The question now sits in the centre on a soft, grainy violet glow, with the buttons right under it. It fits at the four computer, tablet and phone sizes I checked.
- **Everywhere it appears:** the real watch page and the "Your link is ready" screen used the same drawing, so both are fixed too.

[…]

## Anirudh

the dark and light option in hompage isnt working

## Claude

[…]

- **Dark and Light buttons:** you were right, they did nothing useful. The click was saved, but the shop's button kept switching colours, and Tom said "Dark for me too" even after you picked Light. Now the shop's button takes the colour you pick and keeps it, and Tom agrees with you. I clicked both at computer and phone sizes, and also one after the other.

[…]

## Anirudh

[…] i need this core functionalities to be present as they are in loom in my loop

## Claude

All four core functions now work in Loop the way people expect from Loom. Three smaller pieces were missing, so I built them. […]

- **Where to find them:** "Start over" is under the **⋯** button while recording. Microphone and camera choice is under **⋯** before you record. It shows only if you have more than one, and after you've allowed access once.

[…]

# Framing, backgrounds and sharing, 1 January 2027

The answers in this part are summaries written for this log, not quotes.

## Anirudh

i should be able to place my video anywhere in the frame through loop
no fixed video place
should have option to record only one specific part of the screen

[…] change video backgrounds, stills/ blur effect

[…] after recording it has to have options like private or public - open, preview, copy link

[…] The black options should have transparent slider to switch

## What changed

- **Part of the screen:** turn on "Part of it", drag over the area, and only that is recorded.
- **You, anywhere:** drag yourself to any place before or during the recording, in three sizes.
- **Background:** your room, blur, three plain walls or your own picture. The browser finds you in the picture itself, so the camera picture is not sent to another service. The first version took 7.5 seconds to start on the test computer. It now works on a smaller picture and takes 1.7.
- **After recording:** Private or Public, then Preview, Open and Copy link, with a pane of glass that slides to your choice.

**Found by the tests before publishing, both fixed:** the backgrounds made the ⋯ menu so tall that a fast click on Cover could miss, and one switch ran off narrow screens. Backgrounds now have their own button.

**Not tested:** a real webcam. The tests use a photo and a moving pattern as the camera.

## Anirudh

i selected video to be public or private - but im unable to change it again

## What changed

The switch only showed right after recording. It now sits at the top of every video page you own and keeps your choice. Private turns off every link to the video, so an older one cannot let anybody in. A test changes it, reloads the page, and opens the link as a stranger each time.

## Anirudh

add a demo video on my live website […] and embed it

## What changed

An animated tour of 36 seconds now opens the "how it works" part of the home page: the whole screen or a part of it, yourself anywhere in the picture, the background, the pinned question, the answer, and who can watch. It is drawn by `scripts/make-tour.mjs`. The film of the real app follows it.

## Anirudh

the image in the sample can be swapped with my speaking video for realism

## What changed

The tour on the live site shows a clip of Anirudh, without its sound, instead of the drawn person. The backgrounds in it are made by the app's own code. The clip stays out of this repository, so the file here still has the drawing. `make-tour.mjs --camera` makes the other version from any square clip.
