import Link from 'next/link';
import { Ic, Logo } from '@/components/bits';
import { Demo } from '@/components/landing/demo';
import { Reasons } from '@/components/landing/reasons';
import { currentUser } from '@/server/auth';

export default async function Page() {
  const user = await currentUser().catch(() => null);
  const record = user ? '/record' : '/signup?next=%2Frecord';
  return (
    <div className="landing">
      <div className="hero world">
        <header className="top between">
          <Logo href="/" />
          <div className="row">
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
          </div>
        </header>
        <h1 className="big">
          <span>Send a video. Get an</span> <em>answer.</em>
        </h1>
        <div className="show">
          <div className="pitch">
            <p className="lead">
              Record your screen and pin a question to the moment it matters. The video stops there and waits for a reply.
            </p>
            <Link className="btn ink large" href={record}>
              <Ic n="rec" />
              Record your first video
            </Link>
          </div>
          <Demo />
        </div>
      </div>
      <main>
        <h2 className="big">
          Made for the things
          <br />
          that go wrong.
        </h2>
        <Reasons />
      </main>
      <footer className="end world">
        <p className="big">
          Close the <em>loop.</em>
        </p>
        <Link className="btn ink large" href={record}>
          <Ic n="rec" />
          Record your first video
        </Link>
        <nav className="fine" aria-label="More">
          {!user && (
            <>
              <Link href="/signup">Sign up</Link>
              <Link href="/login">Sign in</Link>
            </>
          )}
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </footer>
    </div>
  );
}
