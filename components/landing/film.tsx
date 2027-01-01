import film from './film.json';
import { Reel } from './reel';

const CHAPTERS = [
  { title: 'Hide what is private', text: 'Drag over it. The last five seconds are erased there too.' },
  { title: 'Get an answer', text: 'The video stops at your question. Viewers need no account.' },
  { title: 'Close the loop', text: 'Write what you decided. Everyone with the link sees it.' },
].map((c, i) => ({ ...c, from: film.starts[i], to: film.starts[i + 1] ?? film.length }));

/** The app itself, filmed in use by scripts/make-film.mjs. */
export const Film = () => (
  <Reel
    name="film"
    label="Loop in use: a private price is covered, a teammate answers a question inside the video, and the decision is written down"
    chapters={CHAPTERS}
  />
);

/** What you can do with it, drawn by scripts/make-tour.mjs. */
export const Tour = () => (
  <Reel
    name="tour"
    label="An animated tour: record a whole screen or a part of it, place yourself in the picture, change your background, pin a question, get an answer, and choose who can watch"
  />
);
