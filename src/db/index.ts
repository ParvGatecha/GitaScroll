// src/db/index.ts
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _drizzleDb: NodePgDatabase<typeof schema> | undefined;
  var _dbInitPromise: Promise<void> | undefined;
}

function isAmplifyBackendConfigured(): boolean {
  return Boolean(
    process.env['AMPLIFY_BACKEND_BRANCH_ARN'] ||
      process.env['AMPLIFY_BACKEND_URL'],
  );
}

function createStandardPool(): Pool {
  const port = process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined;
  const useSsl = process.env['SQL_SSL'] === 'true' || process.env['SQL_SSL'] === '1';

  const nextPool = new Pool({
    host: process.env['SQL_HOST'],
    port: Number.isFinite(port) ? port : undefined,
    user: process.env['SQL_USER'],
    password: process.env['SQL_PASSWORD'],
    database: process.env['SQL_DB_NAME'],
    ssl: useSsl
      ? { rejectUnauthorized: process.env['SQL_SSL_REJECT_UNAUTHORIZED'] !== 'false' }
      : undefined,
    max: 10,
    connectionTimeoutMillis: 15000,
  });

  nextPool.on('error', (err) => {
    console.error('Unexpected error on idle SQL pool client:', err);
  });
  return nextPool;
}

export const createPool = (): Pool => {
  if (!global._postgresPool) {
    global._postgresPool = createStandardPool();
  }
  return global._postgresPool;
};

let pool: Pool = global._postgresPool ?? createStandardPool();
global._postgresPool = pool;
let db: NodePgDatabase<typeof schema> = global._drizzleDb ?? drizzle(pool, { schema });
global._drizzleDb = db;

/**
 * Ensures the Drizzle pool is connected via @aws-amplifygen3/db-js when running
 * against an Amplify Gen 3 backend (cloud or local stack). Falls back to standard
 * SQL_* env vars for self-hosted Postgres / RDS.
 */
export async function ensureDbReady(): Promise<void> {
  if (!isAmplifyBackendConfigured()) {
    return;
  }
  if (global._dbInitPromise) {
    return global._dbInitPromise;
  }

  global._dbInitPromise = (async () => {
    const { createDatabaseConnector } = await import('@aws-amplifygen3/db-js');
    const connector = createDatabaseConnector();
    const pgConfig = await connector.pgConfig();
    const amplifyPool = new Pool({
      ...pgConfig,
      max: 5,
    });
    amplifyPool.on('error', (err) => {
      console.error('Unexpected error on idle Amplify Postgres pool client:', err);
    });
    pool = amplifyPool;
    global._postgresPool = amplifyPool;
    db = drizzle(amplifyPool, { schema });
    global._drizzleDb = db;
  })().catch((err) => {
    global._dbInitPromise = undefined;
    throw err;
  });

  return global._dbInitPromise;
}

export { db, pool };
