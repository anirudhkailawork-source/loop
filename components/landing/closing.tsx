const Tick = () => (
  <svg viewBox="0 0 24 24">
    <path d="m4 13 5.5 5.5L20 6.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const MOMENTS = [
  { first: 'You pin a question', then: 'to the moment it matters.', sign: '0:08' },
  { first: 'The video stops there', then: 'and waits for a reply.', sign: '?' },
  { first: 'They answer.', then: 'The loop closes.', sign: <Tick /> },
];

/** A ring of light that closes as you scroll, and what happens on the way round. app/closing.css moves it, without any script. */
export function Closing() {
  return (
    <section className="closing" aria-label="What Loop does">
      <div className="closing-track">
        <div className="closing-view">
          <ol>
            {MOMENTS.map(m => (
              <li key={m.first}>
                {m.first} <span>{m.then}</span>
              </li>
            ))}
          </ol>
          <div className="halo" aria-hidden="true">
            <svg viewBox="0 0 400 400">
              <circle className="halo-path" cx="200" cy="200" r="150" />
              <circle className="halo-glow wide" cx="200" cy="200" r="150" pathLength="100" />
              <circle className="halo-glow" cx="200" cy="200" r="150" pathLength="100" />
              <circle className="halo-line" cx="200" cy="200" r="150" pathLength="100" />
            </svg>
            {MOMENTS.map(m => (
              <b key={m.first}>{m.sign}</b>
            ))}
          </div>
        </div>
      </div>
      <div className="dawn" />
    </section>
  );
}
