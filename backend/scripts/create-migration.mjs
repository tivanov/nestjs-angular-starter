// Usage: npm run migration:create -- BackfillUserFlags
// Creates src/migrations/scripts/<timestamp>-<name>.migration.ts and registers it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const migrationsDir = join(backendDir, 'src', 'migrations');
const registryPath = join(migrationsDir, 'registry.ts');
const IMPORTS_MARKER = '// </migration-imports>';
const LIST_MARKER = '// </migration-list>';

function fail(message) {
  console.error(message);
  process.exit(1);
}

const input = process.argv[2];
if (!input || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(input)) {
  fail('Usage: npm run migration:create -- <Name>   (PascalCase or kebab-case)');
}

// Accepts BackfillUserFlags, backfillUserFlags and backfill-user-flags.
const words = input
  .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
  .split(/[\s_-]+/)
  .filter(Boolean)
  .map((word) => word.toLowerCase());
const kebab = words.join('-');
const pascal = words
  .map((word) => word[0].toUpperCase() + word.slice(1))
  .join('');
// YYYYMMDDHHmmss in UTC
const timestamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);

const name = `${timestamp}-${kebab}`;
const className = `${pascal}${timestamp}`;
const filePath = join(migrationsDir, 'scripts', `${name}.migration.ts`);

const registry = readFileSync(registryPath, 'utf8');
for (const marker of [IMPORTS_MARKER, LIST_MARKER]) {
  if (!registry.includes(marker)) {
    fail(
      `Marker "${marker}" not found in ${registryPath}. Restore it and retry.`,
    );
  }
}

if (existsSync(filePath)) {
  fail(`${filePath} already exists.`);
}

const template = `import { MigrationScript } from '../core/migration.decorator.js';
import type {
  IMigration,
  MigrationContext,
} from '../core/migration.interface.js';

// Runs in a transaction by default. Add \`transactional: false\` for work MongoDB
// rejects in a transaction, or backfills too long for one (make those idempotent).
@MigrationScript({
  name: '${name}',
  description: '${words.join(' ').replace(/^./, (c) => c.toUpperCase())}',
})
export class ${className} implements IMigration {
  async up(ctx: MigrationContext) {
    // Pass { session: ctx.session } to every read and write, e.g.
    // await ctx.collection('users').updateMany({}, { $set: {} }, { session: ctx.session });
    ctx.logger.log('Applying');
  }

  // Delete down() if this migration cannot be reverted.
  async down(ctx: MigrationContext) {
    ctx.logger.log('Reverting');
  }
}
`;

writeFileSync(filePath, template, { flag: 'wx' });

// Replacer functions keep the indentation in front of each marker.
const updated = registry
  .replace(
    IMPORTS_MARKER,
    () =>
      `import { ${className} } from './scripts/${name}.migration.js';\n${IMPORTS_MARKER}`,
  )
  .replace(LIST_MARKER, () => `${className},\n  ${LIST_MARKER}`);
writeFileSync(registryPath, updated);

console.log(`Created ${relative(process.cwd(), filePath)}`);
