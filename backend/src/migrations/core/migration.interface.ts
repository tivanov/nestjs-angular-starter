import type { Logger, Type } from '@nestjs/common';
import type { ClientSession, Connection, mongo } from 'mongoose';
import { MigrationRunSourceEnum } from '@app/contracts';

export interface MigrationContext {
  connection: Connection;
  db: mongo.Db;
  /** Set when the migration is transactional. Pass it to every read and write. */
  session?: ClientSession;
  logger: Logger;
  source: MigrationRunSourceEnum;
  /** Raw collection access. Prefer this over Mongoose models, which change over time. */
  collection<T extends mongo.Document = any>(name: string): mongo.Collection<T>;
  /**
   * Resolves any provider in the app. Pass `session` to its methods explicitly,
   * otherwise their writes happen outside the migration's transaction.
   */
  get<T>(token: Type<T> | string): T;
}

export interface IMigration {
  up(ctx: MigrationContext): Promise<void>;
  /** Leave undefined to make the migration irreversible. */
  down?(ctx: MigrationContext): Promise<void>;
}

export type MigrationClass = new () => IMigration;

/** A registry entry together with its decorator metadata. */
export interface RegisteredMigration {
  name: string;
  description?: string;
  transactional: boolean;
  reversible: boolean;
  cls: MigrationClass;
}
