'use client';
import { Gate } from '@/components/forms';

export default function Problem({ reset }: { reset: () => void }) {
  return (
    <Gate line="Lost the thread">
      <div className="box">
        <h1>That did not load</h1>
        <p>Something went wrong on our side. Your videos are safe.</p>
        <button className="btn ink" onClick={reset}>
          Try again
        </button>
      </div>
    </Gate>
  );
}
