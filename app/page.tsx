import Link from 'next/link';
import { Ic, Logo } from '@/components/bits';
import { Closing } from '@/components/landing/closing';
import { Demo } from '@/components/landing/demo';
import { Film, Tour } from '@/components/landing/film';
import { Facts, Mishaps } from '@/components/landing/story';
import { currentUser } from '@/server/auth';

export default async function Page() {
  const user = await currentUser().catch(() => null);
  const record = user ? '/record' : '/signup?next=%2Frecord';
  return (
    <div className="landing">
      <section className="hero world">
        <header className="top between">
          <Logo href="/" />
          <nav className="float wide-only" aria-label="On this page">
            <a href="#how">How it works</a>
            <Link href="/privacy">Privacy</Link>
          </nav>
          <nav className="row" aria-label="Account">
            {user ? (
              <Link className="btn" href="/home">
                Open Loop
              </Link>
            ) : (
              <>
                <Link className="btn plain" href="/login">
                  Sign in
                </Link>
                <Link className="btn" href="/signup">
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </header>
        <div className="frame">
          <p className="lead">
            Record your screen and pin a question to the moment it matters. The video stops there and waits for a reply.
          </p>
          <Demo />
          <h1 className="big">
            <span>Send a video.</span>{' '}
            <span>
              Get an <em>answer.</em>
            </span>
          </h1>
          <Link className="btn large" href={record}>
            <Ic n="rec" />
            Record your first video
          </Link>
        </div>
        <Facts />
      </section>

      <div className="dark-room">
        <Closing />
        <section id="how" className="showing">
          <h2>
            The short version <span>takes 36 seconds.</span>
          </h2>
          <Tour />
        </section>
        <section className="showing">
          <h2>
            One video, <span>start to finish.</span>
          </h2>
          <Film />
        </section>
        <div className="dawn" />
      </div>

      <main>
        <section>
          <h2>
            Made for the days <span>things go wrong.</span>
          </h2>
          <Mishaps />
        </section>
      </main>

      <footer className="foot">
        <p className="big">
          Close the <em>loop.</em>
        </p>
        <nav aria-label="More">
          <div>
            <h3>Loop</h3>
            <Link href={record}>Record a video</Link>
            {user ? (
              <Link href="/home">Your videos</Link>
            ) : (
              <>
                <Link href="/signup">Sign up</Link>
                <Link href="/login">Sign in</Link>
              </>
            )}
          </div>
          <div>
            <h3>Trust</h3>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </div>
        </nav>
      </footer>
    </div>
  );
}
