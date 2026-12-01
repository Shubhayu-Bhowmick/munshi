import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

type DB = ReturnType<typeof drizzle<typeof schema>>;

let instance: DB | null = null;

/**
 * Lazy: Next evaluates modules at build time to collect route config, and a
 * connection built at import time fails the build when env vars aren't present
 * yet. Connect on first query instead.
 */
function client(): DB {
  if (!instance) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    instance = drizzle(neon(url), { schema });
  }
  return instance;
}

export const db = new Proxy({} as DB, {
  get: (_target, prop, receiver) => Reflect.get(client(), prop, receiver),
});

export * from './schema';
