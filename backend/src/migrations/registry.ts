import type { MigrationClass } from './core/migration.interface.js';

// Ordered by name. Managed by `npm run migration:create`; edit by hand only to remove entries.
// <migration-imports>
import { InitMigrations20261210000000 } from './scripts/20261210000000-init-migrations.migration.js';
// </migration-imports>

export const MIGRATIONS: MigrationClass[] = [
  // <migration-list>
  InitMigrations20261210000000,
  // </migration-list>
];
