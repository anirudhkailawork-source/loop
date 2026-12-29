// Local database for development: real Postgres, in this process, saved in .data/
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { mkdirSync } from 'node:fs';
mkdirSync('.data', { recursive: true });
const db = await PGlite.create(process.env.PGDATA_DIR || '.data/pg');
await new PGLiteSocketServer({ db, port: 5433, host: '127.0.0.1' }).start();
console.log('database ready on 5433');
