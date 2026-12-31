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

const STEPS = [
  { at: '9:00', title: 'Record', text: 'Show the page and pin your question at 0:08.' },
  { at: '9:02', title: 'Share', text: 'Paste one link in the chat.' },
  {
    at: '9:05',
    title: 'People answer',
    text: 'The video stops at your question. Three people pick, and you see who still owes you a reply.',
  },
  { at: '10:15', title: 'Close', text: 'Write what you decided. Everyone who opens the link sees it.' },
];

/** An example morning, drawn as a timeline. */
export function Timeline() {
  return (
    <ol className="morning">
      {STEPS.map(s => (
        <li key={s.at}>
          <time>{s.at}</time>
          <div>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const QUESTIONS = [
  ['Do people need an account to watch?', 'No. They open the link, watch, answer and comment. Only the person recording signs up.'],
  [
    'What if my browser crashes while I record?',
    'The recording is saved in small pieces as you go. Open your library again and rescue what was recorded.',
  ],
  ['Can I take a video back?', 'Yes. Turn off a link and it stops working at once, even for someone who is watching.'],
  [
    'Who can see my videos?',
    'Only you, until you share a link or show the video to your workspace. You can add a password or an end date to any link.',
  ],
  ['Which browser should I use?', 'Record in Chrome on a computer. That is where we test Loop.'],
  ['Can I delete everything?', 'Yes. Account settings has a button that erases your account, your videos and their links.'],
];

export function Questions() {
  return (
    <div className="questions">
      {QUESTIONS.map(([question, answer]) => (
        <details key={question} name="questions">
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  );
}
