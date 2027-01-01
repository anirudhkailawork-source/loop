// Films a real page: what it shows, where the pointer goes, and what the camera looks at.
const ease = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PAN = 1000;
const FADE = 260;

export async function camera(page, { width, height }) {
  const cdp = await page.context().newCDPSession(page);
  const shots = [];
  let shot = null,
    at = [width * 0.5, height * 0.62],
    view = { cx: 0.5, cy: 0.5, s: 1 };
  cdp.on('Page.screencastFrame', f => {
    shot?.frames.push({ t: f.metadata.timestamp * 1000, jpg: f.data });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const middle = async where => {
    if (Array.isArray(where)) return where;
    const box = await page.locator(where).first().boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const self = {
    shots,
    wait: sleep,
    /** Starts a shot. `fade` marks the first one of a chapter. */
    async roll(fade = false) {
      shot = { frames: [], moves: [], looks: [{ t: 0, ...view }], clicks: [], fade };
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94 });
      while (!shot.frames.length) await sleep(10);
      shot.from = Date.now();
      shot.moves.push({ t: shot.from, at });
    },
    async cut() {
      shot.to = Date.now();
      await sleep(60);
      await cdp.send('Page.stopScreencast');
      shots.push(shot);
      shot = null;
    },
    /** Looks at a place, `s` times closer. Without a place it shows everything. */
    async look(where, s = 1) {
      const [x, y] = where ? await middle(where) : [width / 2, height / 2];
      view = { cx: clamp(x / width, 0.5 / s, 1 - 0.5 / s), cy: clamp(y / height, 0.5 / s, 1 - 0.5 / s), s };
      shot?.looks.push({ t: Date.now(), ...view });
    },
    async go(where, ms = 700) {
      const to = await middle(where),
        from = at,
        t0 = Date.now();
      for (let k = 0; k < 1;) {
        k = Math.min(1, (Date.now() - t0) / ms);
        const e = ease(k);
        at = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e];
        await page.mouse.move(...at);
        shot?.moves.push({ t: Date.now(), at });
        await sleep(12);
      }
    },
    async click(where, ms) {
      await self.go(where, ms);
      await sleep(120);
      shot?.clicks.push(Date.now());
      await page.mouse.down();
      await page.mouse.up();
    },
    type: text => page.keyboard.type(text, { delay: 30 }),
  };
  return self;
}

/** Writes the shots one after another and returns when each chapter starts, in seconds. */
export async function develop(shots, film, { width, height, fps }) {
  const starts = [];
  let n = 0;
  for (const [i, shot] of shots.entries()) {
    if (shot.fade) starts.push(+(n / fps).toFixed(2));
    const last = !shots[i + 1] || shots[i + 1].fade;
    let f = -1,
      m = 0;
    for (let t = shot.from; t < shot.to; t += 1000 / fps, n++) {
      const before = f;
      while (f < 0 || (shot.frames[f + 1] && shot.frames[f + 1].t <= t)) f++;
      while (shot.moves[m + 1] && shot.moves[m + 1].t <= t) m++;
      let v = shot.looks[0];
      for (const l of shot.looks.slice(1)) {
        const k = ease(clamp((t - l.t) / PAN, 0, 1));
        v = { cx: v.cx + (l.cx - v.cx) * k, cy: v.cy + (l.cy - v.cy) * k, s: v.s + (l.s - v.s) * k };
      }
      const x = clamp(v.cx - 0.5 / v.s, 0, 1 - 1 / v.s),
        y = clamp(v.cy - 0.5 / v.s, 0, 1 - 1 / v.s);
      const [px, py] = shot.moves[m].at;
      const click = shot.clicks.findLast(c => c <= t);
      await film.add(f === before ? null : Buffer.from(shot.frames[f].jpg, 'base64'), {
        x,
        y,
        s: v.s,
        px: (px - x * width) * v.s,
        py: (py - y * height) * v.s,
        press: click && t - click < 420 ? (t - click) / 420 : 0,
        dark: Math.max(shot.fade && i ? 1 - (t - shot.from) / FADE : 0, last ? 1 - (shot.to - t) / FADE : 0, 0),
      });
    }
  }
  return { starts, length: +(n / fps).toFixed(2) };
}
