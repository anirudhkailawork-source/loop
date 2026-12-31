import postgres from 'postgres';
import { readFileSync } from 'node:fs';
const url = process.env.DATABASE_URL,
  here = /127\.0\.0\.1|localhost/.test(url);
const sql = postgres(url, { prepare: false, max: 1, ssl: here ? false : 'require', onnotice() {} });
await sql.unsafe(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
console.log('schema applied');
await sql.end();
