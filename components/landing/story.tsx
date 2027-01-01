const FACTS = [
  ['Record', 'In your browser', 'Screen, camera, or both'],
  ['Share', 'One link', 'Ready when you press stop'],
  ['Watch', 'No account needed', 'Answer right on the video'],
  ['Protect', 'Cover anything', 'Even up to five seconds late'],
];

/** The short version, right under the picture. */
export function Facts() {
  return (
    <dl className="facts">
      {FACTS.map(([name, fact, more]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{fact}</dd>
          <dd className="small">{more}</dd>
        </div>
      ))}
    </dl>
  );
}

const MISHAPS = [
  ['Sent it to the wrong person?', 'Turn the link off. It stops at once, even in the middle of playing.'],
  ['Said the wrong thing?', 'Record it again. Every link you already sent plays the new version.'],
  ['Browser closed while you recorded?', 'Open your library. What you recorded is waiting to be rescued.'],
];

export function Mishaps() {
  return (
    <dl className="mishaps">
      {MISHAPS.map(([trouble, help]) => (
        <div key={trouble}>
          <dt>{trouble}</dt>
          <dd>{help}</dd>
        </div>
      ))}
    </dl>
  );
}
