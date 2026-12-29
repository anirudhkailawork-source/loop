import Link from 'next/link'; import { Ic, Logo } from '@/components/bits'; import { HeroRing } from '@/components/hero'; import { currentUser } from '@/server/auth'; import { USES } from '@/lib/uses';
const to = (u: unknown, path: string) => (u ? path : `/signup?next=${encodeURIComponent(path)}`);
export default async function Page() {
  const u = await currentUser().catch(() => null);
  return <><div className="hero world"><header className="top between"><Logo href="/" /><nav className="menu" aria-label="Page"><a href="#uses">Uses</a><a href="#trust">What it protects</a></nav><div className="row">{u ? <Link className="btn" href="/home"><Ic n="go" />Open Loop</Link> : <><Link className="btn plain" href="/login">Sign in</Link><Link className="btn" href="/signup"><Ic n="rec" />Start a loop</Link></>}</div></header>
    <p className="lead">Record your screen and pin a question to the moment it matters. The loop stays open until a person replies.</p>
    <HeroRing />
    <div className="heads"><h1 className="big"><span>Send a video.</span> <span>Get an <em>answer.</em></span></h1><Link className="btn ink large" href={to(u, '/record')}><Ic n="rec" />Record your first loop</Link></div></div>
    <main className="land"><section id="uses"><h2 className="big">One question.<br />Four places it gets stuck.</h2><div className="uses">{USES.map(x => <Link key={x.id} href={to(u, `/record?for=${x.id}`)} className="use world"><h3 className="big">{x.name}</h3><p>{x.line}</p><p className="ready"><span className="small">Ready to pin</span>{x.asks[0].prompt}</p><Ic n="go" /></Link>)}</div></section>
      <section id="trust"><h2 className="big">Built for what goes wrong.</h2><dl className="facts">
        <div><dt>Secrets come off the tape</dt><dd>Cover part of the screen while you record, and erase the last five seconds if you were late. You can also cover something afterwards: the old version is deleted.</dd></div>
        <div><dt>Your recording survives</dt><dd>Video uploads while you talk, with a copy of anything unsent kept in your browser. A crash or lost connection costs seconds.</dd></div>
        <div><dt>One link per person</dt><dd>Give each link its own password, end date and view limit. Turn one off and it stops, even in the middle of playing.</dd></div>
        <div><dt>New take, same link</dt><dd>Record it again, and every link you already sent plays the new version.</dd></div></dl></section></main>
    <footer className="end world"><p className="big">Close the <em>loop.</em></p><Link className="btn ink large" href={to(u, '/record')}><Ic n="rec" />Record your first loop</Link></footer></>;
}
