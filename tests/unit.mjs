// The small pure rules, without a browser or a database. Usage: npm run test:unit
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readRange } from '../lib/byte-range.ts';
import { call, clock } from '../lib/call.ts';
import { keepInside, withoutSilenced } from '../lib/cut.ts';

test('no range, or one that cannot be read, means the whole file', () => {
  for (const header of [null, '', 'bytes=-', 'bytes=a-b', 'items=0-5']) assert.equal(readRange(header, 1000, 400), null);
});
test('a range is cut to the largest answer and to the end of the file', () => {
  assert.deepEqual(readRange('bytes=0-', 1000, 400), { from: 0, to: 399 });
  assert.deepEqual(readRange('bytes=900-2000', 1000, 400), { from: 900, to: 999 });
  assert.deepEqual(readRange('bytes=10-19', 1000, 400), { from: 10, to: 19 });
});
test('the last bytes can be asked for, even more than there are', () => {
  assert.deepEqual(readRange('bytes=-100', 1000, 400), { from: 900, to: 999 });
  assert.deepEqual(readRange('bytes=-5000', 300, 400), { from: 0, to: 299 });
});
test('a range after the end, or backwards, is outside', () => {
  assert.equal(readRange('bytes=1000-', 1000, 400), 'outside');
  assert.equal(readRange('bytes=20-10', 1000, 400), 'outside');
  assert.equal(readRange('bytes=-0', 1000, 400), 'outside');
});

const lines = [
  { at: 0, end: 900, text: 'before' },
  { at: 1000, end: 2000, text: 'inside' },
  { at: 2500, end: 4000, text: 'over the edge' },
];
test('a trim drops what it cuts and moves the rest to the new start', () => {
  assert.deepEqual(keepInside(lines, { start: 1000, end: 3000 }), [{ at: 0, end: 1000, text: 'inside' }]);
});
test('silenced words leave the transcript, neighbours stay', () => {
  assert.deepEqual(
    withoutSilenced(lines, [{ start: 900, end: 1001 }]).map(l => l.text),
    ['before', 'over the edge'],
  );
});
test('the clock reads like a clock', () => {
  assert.deepEqual([-5, 0, 8000, 61_500, 3_661_000].map(clock), ['0:00', '0:00', '0:08', '1:01', '1:01:01']);
});

test('a silent connection is tried again, but only when repeating is safe', async t => {
  let asked = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    if (++asked === 1) throw new DOMException('silent', 'TimeoutError');
    return Response.json({ ok: true });
  });
  assert.deepEqual(await call('watch/x/answers', 'POST', {}, true), { ok: true });
  assert.equal(asked, 2);
  asked = 0;
  await assert.rejects(call('videos', 'POST', {}), /took too long/);
  assert.equal(asked, 1);
});
