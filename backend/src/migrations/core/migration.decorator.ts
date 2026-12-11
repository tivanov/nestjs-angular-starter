import 'reflect-metadata';
import type { MigrationClass } from './migration.interface.js';

export interface MigrationScriptOptions {
  /** `YYYYMMDDHHmmss-kebab-case`. Never change it once the migration was applied. */
  name: string;
  description?: string;
  /** Defaults to true. */
  transactional?: boolean;
}

export type MigrationScriptMetadata = MigrationScriptOptions & {
  transactional: boolean;
};

const MIGRATION_METADATA = Symbol('migration');

export const MigrationScript =
  (options: MigrationScriptOptions): ClassDecorator =>
  (target) => {
    Reflect.defineMetadata(
      MIGRATION_METADATA,
      { transactional: true, ...options },
      target,
    );
  };

/** Returns undefined for classes without `@MigrationScript`. */
export function getMigrationMetadata(
  cls: MigrationClass,
): MigrationScriptMetadata | undefined {
  return Reflect.getMetadata(MIGRATION_METADATA, cls);
}
