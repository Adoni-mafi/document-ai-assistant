import { mkdirSync } from 'node:fs';
import { defineConfig } from 'prisma/config';
import { databaseUrl, storageFolder } from './src/config.js';

// The Prisma command line does not read .env by itself
try {
  process.loadEnvFile();
} catch {
  // No .env file: use the defaults
}

mkdirSync(storageFolder(), { recursive: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: databaseUrl() },
});
