// A database line that accepts a connection and then says nothing, as after a server slept. Usage: npm run test:asleep
import assert from 'node:assert/strict';
import { connect, createServer } from 'node:net';
import { test } from 'node:test';

let silent = 0;
const lines = new Set();
const relay = createServer(client => {
  lines.add(client);
  if (silent > 0) return void silent--; // accepted, never answered
  const database = connect(5433, '127.0.0.1');
  client.pipe(database).pipe(client);
  for (const end of [client, database]) end.on('error', () => (client.destroy(), database.destroy()));
});
await new Promise(ready => relay.listen(0, '127.0.0.1', ready));
process.env.DATABASE_URL = `postgres://postgres:postgres@127.0.0.1:${relay.address().port}/postgres`;
const { awake, sql } = await import('../server/db.ts');

test('a dead line is replaced before a request depends on it', async () => {
  silent = 1;
  const began = Date.now();
  await awake(true);
  const [row] = await sql.begin(tx => tx`select 1 as n`);
  assert.equal(row.n, 1);
  assert.ok(Date.now() - began < 5000, 'took too long');
});
test.after(async () => {
  await sql.end({ timeout: 1 });
  for (const line of lines) line.destroy();
  relay.close();
});
