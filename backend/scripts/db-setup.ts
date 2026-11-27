import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const dbUrl = process.env.DATABASE_URL || 'file:./dev.db';
const isPostgres = dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://');

console.log(`[DB Setup] Database URL detected: ${isPostgres ? 'PostgreSQL' : 'SQLite'}`);

const targetSchema = isPostgres ? 'prisma/schema.prisma' : 'prisma/schema.sqlite.prisma';
const activeSchema = 'prisma/schema.prisma';

if (!isPostgres) {
  // Back up postgres schema to schema.postgres.prisma if not already backed up
  if (!fs.existsSync(path.join(__dirname, '../prisma/schema.postgres.prisma'))) {
    fs.copyFileSync(
      path.join(__dirname, '../prisma/schema.prisma'),
      path.join(__dirname, '../prisma/schema.postgres.prisma')
    );
  }
  // Copy sqlite schema to schema.prisma so prisma client generates standard models
  fs.copyFileSync(
    path.join(__dirname, '../prisma/schema.sqlite.prisma'),
    path.join(__dirname, '../prisma/schema.prisma')
  );
}

const args = process.argv.slice(2);
const command = args[0] || '--setup';

try {
  if (command === '--generate' || command === '--setup') {
    console.log('[DB Setup] Generating Prisma Client...');
    execSync('npx prisma generate', { stdio: 'inherit' });
  }

  if (command === '--push' || command === '--setup') {
    console.log('[DB Setup] Pushing schema to database...');
    execSync('npx prisma db push --accept-data-loss', { stdio: 'inherit' });
  }

  if (command === '--seed' || command === '--setup') {
    console.log('[DB Setup] Seeding database with financial fixture data...');
    execSync('npx tsx prisma/seed.ts', { stdio: 'inherit' });
  }

  console.log('[DB Setup] Database setup completed successfully!');
} catch (error: any) {
  console.error('[DB Setup] Error during DB setup:', error.message);
  process.exit(1);
}
