'use client';
import { useState } from 'react';
import { Face } from '../watch/face';

/** Three things Loop does that a plain video link does not. Each one can be tried. */
export function Reasons() {
  return (
    <div className="reasons">
      <Reason title="Cover it, even late" text="Drag over anything private while you record. The last five seconds are erased there too.">
        <Payslip />
      </Reason>
      <Reason
        title="A link for each person"
        text="Add a password or an end date. Turn a link off and it stops, even in the middle of playing."
      >
        <Links />
      </Reason>
      <Reason title="New take, same link" text="Made a mistake? Record it again. Every link you already sent plays the new version.">
        <Takes />
      </Reason>
    </div>
  );
}

function Reason({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <article>
      <div className="reason-try">{children}</div>
      <h3>{title}</h3>
      <p>{text}</p>
    </article>
  );
}

function Payslip() {
  const [covered, setCovered] = useState(true);
  return (
    <button className="slip" aria-pressed={covered} onClick={() => setCovered(!covered)}>
      <span>
        Name<b>Asha Rao</b>
      </span>
      <span>
        Team<b>Design</b>
      </span>
      <span>
        Salary<b>€62,400</b>
        <i data-on={covered} />
      </span>
    </button>
  );
}

function Links() {
  const [on, setOn] = useState<Record<string, boolean>>({ 'Jonas Weber': true, 'Priya Nair': true, 'Tom Okafor': false });
  return (
    <div className="slip">
      {Object.entries(on).map(([name, active]) => (
        <label key={name}>
          <Face name={name} size={30} />
          <b>{name.split(' ')[0]}</b>
          <input
            type="checkbox"
            role="switch"
            checked={active}
            aria-label={`Link for ${name}`}
            onChange={() => setOn({ ...on, [name]: !active })}
          />
        </label>
      ))}
    </div>
  );
}

function Takes() {
  const [take, setTake] = useState(1);
  return (
    <div className="takes">
      <button key={take} onClick={() => setTake(take + 1)}>
        <b className="big">Take {take}</b>
        <span>{take === 1 ? 'Record again' : 'Same link'}</span>
      </button>
      <p>loop/s/new-buy-button</p>
    </div>
  );
}
