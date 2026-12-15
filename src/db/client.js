import { mkdirSync } from 'node:fs';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '../generated/prisma/client.ts'; // made by: npm run db:setup
import { databaseUrl, storageFolder } from '../config.js';

mkdirSync(storageFolder(), { recursive: true });

// One shared connection for the whole server
export const db = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: databaseUrl() }),
});
