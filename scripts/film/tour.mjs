// The stage of the animated tour: one page with every prop on it, and `show(t)`, which puts each of them where it belongs at second `t`.
import { INK, PAPER, shop } from './shop.mjs';

/** When each line starts, in seconds. */
export const LINES = [
  [2.6, 'Record your whole screen'],
  [5.8, 'or only the part that matters'],
  [10.2, 'Put yourself anywhere in it'],
  [14.4, 'and change what is behind you'],
  [19, 'Pin a question to the moment'],
  [22.8, 'The video waits for an answer'],
  [27.6, 'You decide who can watch'],
];
export const END = 31.8;
/** When you are in the picture, and what is behind you from which second. */
export const YOU = [10.5, 27.6];
export const BEHIND = [
  [0, 'none'],
  [15.7, 'blur'],
  [16.7, 'violet'],
  [17.7, 'paper'],
];
export const LENGTH = 36;

const ring = id =>
  `<svg class="ring" id="${id}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" pathLength="100" transform="rotate(-60 50 50)"/></svg>`;
const person = `<svg viewBox="0 0 200 200">
  <g id="room"><rect width="200" height="200" fill="#c9b79c"/><rect x="14" y="18" width="52" height="66" rx="3" fill="#dfeaf2"/><path d="M40 18v66M14 50h52" stroke="#a8967c" stroke-width="4"/>
    <rect x="134" y="62" width="66" height="6" fill="#8a7357"/><path d="M142 62V34h9v28zM153 62V28h8v34zM163 62V40h10v22z" fill="#6b4e9b"/><path d="M180 62c-10-12-6-26 2-30 8 8 12 20 4 30z" fill="#5c7340"/></g>
  <g id="walls"><rect id="wall" width="200" height="200"/></g>
  <g id="me"><path d="M62 96c-6-46 18-64 40-64s46 18 40 66c-2 20 4 34 8 44H54c6-12 10-28 8-46z" fill="#2b1b17"/>
    <path d="M22 204c4-40 34-50 60-54h40c26 4 56 14 60 54z" fill="#34421f"/><path d="M84 128h36v24c-8 12-28 12-36 0z" fill="#c98f6d"/>
    <path d="M72 88c0-28 14-40 30-40s30 12 30 40c0 30-16 50-30 50S72 118 72 88z" fill="#dda482"/>
    <path d="M70 92c0-32 14-48 32-48 20 0 34 16 32 46-6-14-16-26-26-30-8 12-24 20-38 32z" fill="#2b1b17"/>
    <g id="eyes" fill="#2b1b17"><ellipse cx="90" cy="93" rx="3" ry="3.800"/><ellipse cx="115" cy="93" rx="3" ry="3.800"/></g>
    <path d="M84 83q6-4 12-1M109 82q6-3 12 1" stroke="#2b1b17" stroke-width="2.500" fill="none" stroke-linecap="round"/>
    <path id="mouth" fill="#8d3f3f"/></g></svg>`;

export const tour = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600&family=Archivo:wdth,wght@75,900&display=block"><style>
  * { box-sizing: border-box; margin: 0 }
  body { width: 1600px; height: 900px; overflow: hidden; color: #f8f6ec; font: 500 20px/1.3 'Hanken Grotesk', sans-serif;
    background: radial-gradient(70% 90% at 50% 0, #6a45ff 0, #43209f 34%, #1c1140 72%, #0e091e 100%) }
  body > *, #win > * { position: absolute }
  #line { top: 62px; width: 100%; text-align: center; font-size: 56px; letter-spacing: -.045em; white-space: pre }
  #line span { display: inline-block }
  #win { overflow: hidden; border-radius: 26px; box-shadow: 0 0 0 1.500px #ffffff40, 0 50px 120px -30px #0e091e }
  iframe { left: 0; top: 0; width: 1280px; height: 720px; border: 0; transform-origin: 0 0 }
  #pick { border: 4px dashed #8159d6; border-radius: 6px; box-shadow: 0 0 0 2000px #0e091ea6 }
  #face { overflow: hidden; border-radius: 50%; box-shadow: 0 0 0 5px #fff, 0 20px 50px -12px #0e091ecc }
  #face canvas { position: absolute; inset: 0; width: 100%; height: 100%; transform: scaleX(-1) }
  #face svg { display: block; width: 100%; height: 100%; transform: scale(1.06) }
  .bar { left: 50%; top: 764px; display: flex; gap: 8px; align-items: center; height: 76px; padding: 0 12px; border-radius: 99px; background: #17102bcc; box-shadow: inset 0 0 0 1.500px #ffffff24, 0 24px 60px -20px #0e091e }
  .bar b { display: flex; align-items: center; height: 52px; padding: 0 24px; border-radius: 99px; font-weight: 600 }
  .bar .go { background: #8159d6; gap: 12px } .bar .go i { width: 15px; height: 15px; border-radius: 50%; background: #fff }
  #looks i { width: 76px; height: 52px; border-radius: 14px; background: linear-gradient(120deg, #c9b79c 20%, #7d8ea0 80%); filter: none }
  #looks i:nth-child(1) { background: linear-gradient(120deg, #c9b79c 50%, #7d8ea0 50%) }
  #looks i:nth-child(3) { background: radial-gradient(circle at 70% 15%, #9a78ff, #4b2aa8 60%, #150d2b) }
  #looks i:nth-child(4) { background: radial-gradient(circle at 70% 15%, #fffaf0, #eee4d2 60%, #cdbfa9) }
  #track { width: 780px } #track u { position: absolute; left: 92px; right: 40px; top: 36px; height: 5px; border-radius: 9px; background: #ffffff33 }
  #track u i { position: absolute; inset: 0; border-radius: 9px; background: #fff; transform-origin: 0 }
  #track svg { width: 52px; height: 52px }
  #pin { position: absolute; display: grid; place-items: center; width: 54px; height: 54px; border-radius: 50%; background: #c4b1e6; color: #17102b; font-size: 27px; font-weight: 600 }
  #ask { inset: 0; display: grid; place-content: center; justify-items: center; gap: 34px; background: radial-gradient(90% 100% at 50% 0, #6a45ff 0, #43209f 46%, #160d33 100%) }
  .big { font: 900 92px/.9 Archivo, sans-serif; font-stretch: 75%; letter-spacing: -.02em; text-transform: uppercase; text-align: center }
  .big em { font-style: normal; color: #c4b1e6 }
  #ask div { display: flex; gap: 14px } #ask b { padding: 19px 46px; border-radius: 99px; background: #f8f6ec; color: #17102b; font-size: 24px; font-weight: 600 }
  #said { left: 50%; top: 764px; padding: 22px 34px; border-radius: 99px; background: #f8f6ec; color: #17102b; font-size: 24px; white-space: nowrap }
  #share { left: 50%; top: 340px; display: grid; justify-items: center; gap: 34px }
  .slide { position: relative; display: grid; grid-template-columns: 1fr 1fr; width: 520px; padding: 8px; border-radius: 99px; background: #ffffff1a; box-shadow: inset 0 0 0 1.500px #ffffff33; font-size: 34px; font-weight: 600; text-align: center }
  .slide b { position: relative; padding: 24px 0; font-weight: 600 }
  .slide i { position: absolute; inset: 8px auto 8px 8px; width: 252px; border-radius: 99px; background: #ffffff38; box-shadow: inset 0 1.500px 0 #ffffff66 }
  #who { font-size: 28px; color: #d9cdf0 }
  .ring { fill: none; stroke: #fff; stroke-width: 15; stroke-linecap: round }
  #start, #finish { left: 50%; top: 50%; display: grid; justify-items: center; gap: 30px; white-space: nowrap }
  #start .ring { width: 190px } #finish .ring { width: 110px } #finish .big { font-size: 150px } #start .big { font-size: 110px }
  #hand { width: 40px; filter: drop-shadow(0 6px 9px #0e091e99); transform-origin: 6px 4px }
</style>
<p id="line"></p>
<div id="win"><iframe></iframe><div id="pick"></div><div id="ask"><p class="big">Dark or light?</p><div><b id="dark">Dark</b><b>Light</b></div></div></div>
<div id="face">${person}</div>
<div class="bar" id="tools"><b>Screen</b><b>Part of it</b><b>Camera</b><b>Background</b><b class="go"><i></i>Start recording</b></div>
<div class="bar" id="looks"><i></i><i></i><i></i><i></i></div>
<div class="bar" id="track"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#f8f6ec"/><path id="sign" fill="#17102b"/></svg><u><i></i></u><span id="pin">?</span></div>
<p id="said"><b>Priya</b> chose Dark</p>
<div id="share"><div class="slide"><i></i><b>Private</b><b>Public</b></div><p id="who"></p></div>
<div id="start">${ring('open')}<p class="big">Loop</p></div>
<div id="finish">${ring('closed')}<p class="big">Send a video.<br>Get an <em>answer.</em></p></div>
<svg id="hand" viewBox="0 0 24 24"><path d="M4 2l15 11-7 1-4 7z" fill="${INK}" stroke="#fff" stroke-width="1.500"/></svg>`;

/** Runs inside the page, once. */
export const prepare = (page, lines, end) =>
  page.evaluate(
    async ([html, lines, end, you, ink, paper]) => {
      const $ = id => document.getElementById(id);
      const frame = document.querySelector('iframe');
      frame.srcdoc = html + '<style>svg { display: none }</style>';
      await new Promise(done => (frame.onload = done));
      await Promise.all([document.fonts.ready, frame.contentDocument.fonts.ready]);
      const buy = frame.contentDocument.querySelector('.buy');

      const ease = x => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
      const settle = x => 1 - (1 - x) ** 4;
      const part = (t, from, long) => Math.min(1, Math.max(0, (t - from) / long));
      /** The value at `t` on a path of [second, value] stops. Values may be lists. */
      const at = (t, stops) => {
        const i = stops.findIndex(s => s[0] > t);
        if (i === 0) return stops[0][1];
        if (i < 0) return stops.at(-1)[1];
        const [[t0, a], [t1, b]] = [stops[i - 1], stops[i]];
        const k = ease((t - t0) / (t1 - t0));
        return Array.isArray(a) ? a.map((v, n) => v + (b[n] - v) * k) : a + (b - a) * k;
      };
      /** Comes in at `from`, leaves at `to`, and rises a little on the way. */
      const stay = (el, t, from, to, move = 30) => {
        const come = settle(part(t, from, 0.7)),
          go = ease(part(t, to - 0.35, 0.35));
        el.style.opacity = come * (1 - go);
        el.style.visibility = t < from || t >= to ? 'hidden' : 'visible';
        el.style.transform = `translate(${el.dataset.centre ?? '0, 0'}) translateY(${(1 - come) * move - go * 14}px)`;
      };
      for (const id of ['tools', 'looks', 'track', 'said', 'share']) $(id).dataset.centre = '-50%, 0';
      for (const id of ['start', 'finish']) $(id).dataset.centre = '-50%, -50%';

      const WHOLE = [0, 0, 1280, 720],
        PART = [690, 140, 570, 430];
      const clicks = [7, 11.1, 15.7, 16.7, 17.7, 25, 29.4];
      const windowAt = t => {
        const [w, h] = at(t, [
          [8.9, [960, 540]],
          [9.9, [716, 540]],
        ]);
        return { x: 800 - w / 2, y: 180, w, h };
      };

      window.show = t => {
        const n = lines.findLastIndex(l => t >= l[0]);
        const line = $('line');
        if (line.dataset.n !== String(n)) {
          line.dataset.n = n;
          line.replaceChildren(
            ...(lines[n]?.[1].split(' ') ?? []).flatMap(w => [Object.assign(document.createElement('span'), { textContent: w }), ' ']),
          );
        }
        const until = lines[n + 1]?.[0] ?? end;
        [...line.children].forEach((w, i) => {
          const come = settle(part(t, lines[n][0] + 0.1 + i * 0.09, 0.6));
          w.style.opacity = come * (1 - part(t, until - 0.3, 0.3));
          w.style.transform = `translateY(${(1 - come) * 34}px)`;
        });

        stay($('start'), t, 0, 2.6, 0);
        $('open').style.strokeDasharray = `${at(t, [
          [0.1, 0],
          [1.7, 100],
        ])} 200`;
        stay($('finish'), t, end, 99);
        $('closed').style.strokeDasharray = `${at(t, [
          [end + 0.2, 78],
          [end + 1.8, 100],
        ])} 200`;

        // The window, and the part of the shop it shows
        const win = $('win'),
          box = windowAt(t);
        stay(win, t, 2.7, 27.6, 60);
        Object.assign(win.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
        const [vx, vy, vw] = at(t, [
          [8.9, WHOLE],
          [9.9, PART],
        ]);
        const s = box.w / vw;
        frame.style.transform = `scale(${s}) translate(${-vx}px, ${-vy}px)`;
        const drag = ease(part(t, 7, 1.3)),
          pick = $('pick');
        pick.style.visibility = t > 7 && t < 9.9 ? 'visible' : 'hidden';
        pick.style.opacity = 1 - part(t, 9.5, 0.4);
        Object.assign(pick.style, {
          left: `${(PART[0] - vx) * s}px`,
          top: `${(PART[1] - vy) * s}px`,
          width: `${PART[2] * s * drag}px`,
          height: `${PART[3] * s * drag}px`,
        });
        const chosen = t > 25.3;
        const light = !chosen && Math.floor(t / 1.3) % 2 === 1;
        buy.style.background = light ? paper : ink;
        buy.style.color = light ? ink : paper;

        // You
        const face = $('face');
        stay(face, t, ...you, 0);
        const [fx, fy, fr] = at(t, [
          [11.1, [560, 620, 88]],
          [12.9, [1056, 284, 88]],
          [13.5, [1056, 284, 88]],
          [14.6, [962, 524, 180]],
          [18.5, [962, 524, 180]],
          [19.5, [1062, 624, 80]],
        ]);
        Object.assign(face.style, { left: `${fx - fr}px`, top: `${fy - fr}px`, width: `${fr * 2}px`, height: `${fr * 2}px` });
        if ($('room')) {
          $('room').style.filter = `blur(${at(t, [
            [15.7, 0],
            [16.1, 9],
          ])}px)`;
          $('walls').style.opacity = at(t, [
            [16.7, 0],
            [17, 1],
          ]);
          $('wall').style.fill = t < 17.7 ? '#6a45d6' : '#eee4d2';
          $('me').style.transform = `translate(${Math.sin(t * 1.3) * 1.6}px, ${Math.sin(t * 2.1) * 1.2}px)`;
          $('eyes').style.transform = `translateY(${t % 2.7 < 0.1 ? 84 : 0}px) scaleY(${t % 2.7 < 0.1 ? 0.1 : 1})`;
          const say = t < 22.8 ? 3 + 4 * Math.abs(Math.sin(t * 7) * Math.sin(t * 2.3)) : 4;
          $('mouth').setAttribute('d', `M92 113q10 ${say} 21 0q-10 ${say * 2.4} -21 0z`);
        }

        // What is under the window
        stay($('tools'), t, 3, 14.4);
        const on = t < 5.8 ? [0] : t < 10.2 ? [0, 1] : [0, 1, 2];
        [...$('tools').children].slice(0, 4).forEach((b, i) => {
          b.style.background = on.includes(i) ? '#f8f6ec' : 'transparent';
          b.style.color = on.includes(i) ? ink : '#d9cdf0';
        });
        stay($('looks'), t, 14.6, 19);
        const look = t < 15.7 ? 0 : t < 16.7 ? 1 : t < 17.7 ? 2 : 3;
        [...$('looks').children].forEach((b, i) => (b.style.boxShadow = i === look ? '0 0 0 4px #17102b, 0 0 0 7px #c4b1e6' : 'none'));
        stay($('track'), t, 19.2, 25.3);
        document.querySelector('#track u i').style.transform = `scaleX(${0.08 + 0.52 * part(t, 19.4, 3.8)})`;
        const drop = settle(part(t, 20.4, 0.5));
        Object.assign($('pin').style, { left: `${92 + 648 * 0.6 - 27}px`, top: `${11 - 90 * (1 - drop)}px`, opacity: drop });
        $('sign').setAttribute('d', t < 23.2 ? 'M9 8h2.200v8H9zM13 8h2.200v8H13z' : 'M10 7.500v9l7-4.500z');

        // The question, the answer, and who can watch
        const ask = $('ask');
        ask.style.opacity = settle(part(t, 23.2, 0.5)) * (1 - ease(part(t, 25.3, 0.4)));
        ask.style.visibility = t > 23.2 && t < 25.7 ? 'visible' : 'hidden';
        $('dark').style.background = t > 25 ? '#c4b1e6' : '#f8f6ec';
        face.style.opacity *= 1 - settle(part(t, 23.1, 0.3)) + settle(part(t, 25.4, 0.4));
        stay($('said'), t, 25.6, 27.6);
        stay($('share'), t, 27.8, end);
        const shut = at(t, [
          [29.4, 0],
          [29.8, 1],
        ]);
        document.querySelector('.slide i').style.transform = `translateX(${252 * (1 - shut)}px)`;
        $('who').textContent = shut < 0.5 ? 'Anyone with the link can watch.' : 'Only you can see it.';

        // The pointer
        const hand = $('hand');
        const [hx, hy] = at(t, [
          [6, [1240, 800]],
          [6.9, [860, 282]],
          [7, [860, 282]],
          [8.3, [1290, 608]],
          [9.6, [1290, 640]],
          [11, [566, 626]],
          [11.1, [560, 620]],
          [12.9, [1056, 284]],
          [13.5, [1056, 284]],
          [15.5, [758, 806]],
          [15.9, [758, 806]],
          [16.6, [842, 806]],
          [16.9, [842, 806]],
          [17.6, [926, 806]],
          [18.4, [926, 806]],
          [19, [1240, 860]],
          [23.6, [1000, 860]],
          [24.8, [716, 496]],
          [25.4, [716, 496]],
          [26.2, [700, 860]],
          [28.2, [900, 640]],
          [29.3, [676, 404]],
          [31, [676, 420]],
        ]);
        const press = clicks.reduce((p, c) => p + Math.exp(-(((t - c) / 0.09) ** 2)), 0);
        Object.assign(hand.style, { left: `${hx - 6}px`, top: `${hy - 4}px`, transform: `scale(${1 - 0.18 * press})` });
        hand.style.opacity =
          part(t, 6, 0.3) * (1 - part(t, 18.6, 0.3)) +
          part(t, 23.6, 0.3) * (1 - part(t, 25.7, 0.3)) +
          part(t, 28.2, 0.3) * (1 - part(t, 31, 0.3));
      };
    },
    [shop(), lines, end, YOU, INK, PAPER],
  );
