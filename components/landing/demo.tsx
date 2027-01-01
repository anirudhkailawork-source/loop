'use client';
import { useEffect, useRef, useState } from 'react';
import { clock } from '@/lib/call';
import { PixelRing } from '../ring';
import { Face } from '../watch/face';

const LENGTH = 14000;
const ASK_AT = 8200;
/** The film holds both endings: dark first, light right behind it. */
const LIGHT_LATER = 5700;
const BUBBLE_MS = 3000;
const SAID = [
  { name: 'Jonas Weber', at: 1200, text: 'The headline finally breathes. Keep it.' },
  { name: 'Priya Nair', at: 4800, text: 'Can the price sit closer to the button?' },
  { name: 'Tom Okafor', at: 10300, text: '' }, // he agrees with whatever you pick
];

/** The product, playing. It stops at the question and really waits for the visitor. */
export function Demo() {
  const video = useRef<HTMLVideoElement>(null);
  const [now, setNow] = useState(0);
  const [step, setStep] = useState<'playing' | 'asking' | 'closing' | 'answered'>('playing');
  const [choice, setChoice] = useState('');
  const live = useRef({ step, skip: 0 });
  live.current = { step, skip: choice === 'Light' ? LIGHT_LATER : 0 };

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const x = video.current;
      if (!x) return;
      const { step, skip } = live.current;
      const t = Math.max(x.currentTime * 1000 - skip, step === 'playing' ? 0 : ASK_AT);
      setNow(t);
      if (step === 'playing' && t >= ASK_AT) {
        x.pause();
        setStep('asking');
      }
      if (step === 'answered' && (x.ended || t >= LENGTH - 100)) {
        setStep('playing');
        setChoice('');
        x.currentTime = 0;
        void x.play();
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const answer = (o: string) => {
    setChoice(o);
    setStep('closing');
    video.current!.currentTime = (ASK_AT + 100 + (o === 'Light' ? LIGHT_LATER : 0)) / 1000;
    setTimeout(() => {
      setStep('answered');
      void video.current?.play();
    }, 1700);
  };
  const people = [...SAID, ...(choice ? [{ name: 'You', at: ASK_AT + 100, text: choice }] : [])];
  const speaking =
    step === 'asking' || step === 'closing' ? null : people.find(p => now >= p.at && now < p.at + (p.name === 'You' ? 2000 : BUBBLE_MS));

  return (
    <div className="player demo" style={{ '--ar': 16 / 9 } as React.CSSProperties}>
      <div className="screen">
        <video
          ref={video}
          src="/demo.webm"
          poster="/demo.jpg"
          autoPlay
          muted
          playsInline
          preload="auto"
          aria-label="An example recording of a shop page"
        />
        {speaking && (
          <div className="bubble" key={speaking.name}>
            <Face name={speaking.name} size={34} />
            <p>
              <b>{speaking.name}</b>
              {speaking.text || `${choice} for me too.`}
            </p>
          </div>
        )}
        {step === 'asking' && (
          <div className="ask">
            <div className="trouble">
              <p className="ask-from">Mira Sen asks</p>
              <h2 className="big">Which button do we ship?</h2>
              <div className="ask-options">
                {['Dark', 'Light'].map(o => (
                  <button key={o} className="ask-option" onClick={() => answer(o)}>
                    {o}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {step === 'closing' && <Closing />}
      </div>
      <div className="timeline" aria-hidden>
        <div className="rail">
          <i style={{ width: `${Math.min(100, (now / LENGTH) * 100)}%` }} />
        </div>
        {SAID.map(p => (
          <span key={p.name} className="pin-face" style={{ left: `${(p.at / LENGTH) * 100}%` }}>
            <Face name={p.name} size={28} />
          </span>
        ))}
        <span className="pin-ask" data-done={!!choice} style={{ left: `${(ASK_AT / LENGTH) * 100}%` }}>
          ?
        </span>
      </div>
      <div className="status" data-step={step}>
        <Face name="Mira Sen" size={38} />
        <p aria-live="polite">
          <b>{choice ? `You chose ${choice.toLowerCase()}` : step === 'asking' ? 'Mira is waiting for you' : 'Mira needs an answer'}</b>
          {choice
            ? `The button is ${choice.toLowerCase()} now.`
            : step === 'asking'
              ? 'Pick one. The video goes on.'
              : `Her question comes at ${clock(ASK_AT)}.`}
        </p>
      </div>
    </div>
  );
}

function Closing() {
  const [shut, setShut] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShut(true), 60);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="ask world closed" role="status">
      <PixelRing done={shut} />
      <p className="big">Got it</p>
    </div>
  );
}
