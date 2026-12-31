import Link from 'next/link';
import { Logo } from './bits';

/** A quiet page for reading: privacy and terms. */
export function Paper({ title, parts }: { title: string; parts: [heading: string, text: string][] }) {
  return (
    <div className="theatre settings">
      <header className="top between">
        <Logo href="/" />
        <nav className="row">
          <Link className="btn plain" href="/privacy">
            Privacy
          </Link>
          <Link className="btn plain" href="/terms">
            Terms
          </Link>
        </nav>
      </header>
      <main>
        <h1>{title}</h1>
        <article className="card paper">
          {parts.map(([heading, text]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              <p>{text}</p>
            </section>
          ))}
          <p className="small dim">Last changed on 31 December 2026</p>
        </article>
      </main>
    </div>
  );
}
