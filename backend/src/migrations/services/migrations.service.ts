import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { ClientSession, Model } from 'mongoose';
import {
  MigrationDirectionEnum,
  MigrationRunSourceEnum,
  MigrationStatusEnum,
} from '@app/contracts';
import { BaseService } from '../../shared/base/base-service.js';
import type { RegisteredMigration } from '../core/migration.interface.js';
import { Migration } from '../model/migration.model.js';

export interface MigrationRunInfo {
  source: MigrationRunSourceEnum;
  userId?: string;
  durationMs: number;
}

const MAX_ERROR_LENGTH = 4000;

@Injectable()
export class MigrationsService extends BaseService<Migration> {
  constructor(@InjectModel(Migration.name) model: Model<Migration>) {
    super(model);
  }

  /** The whole registry is needed to pick a target, so this is not paged. */
  async getAllOrdered(): Promise<Migration[]> {
    return (await this.objectModel
      .find()
      .sort({ name: 1 })
      .lean()) as Migration[];
  }

  /** Makes the collection mirror the migrations that exist in code. */
  async syncRegistry(registry: RegisteredMigration[]): Promise<void> {
    // On a new database the collection and its unique index are still being built.
    // A transaction that touches the collection meanwhile fails on a lock timeout.
    await this.objectModel.init();

    const names = registry.map((entry) => entry.name);

    await this.objectModel.bulkWrite([
      ...registry.map((entry) => ({
        updateOne: {
          filter: { name: entry.name },
          update: {
            $set: {
              description: entry.description,
              transactional: entry.transactional,
              reversible: entry.reversible,
            },
            $setOnInsert: { status: MigrationStatusEnum.Pending },
          },
          upsert: true,
        },
      })),
      // Back in code: `appliedAt` tells whether it had been applied.
      {
        updateMany: {
          filter: {
            name: { $in: names },
            status: MigrationStatusEnum.Missing,
            appliedAt: { $ne: null },
          },
          update: { $set: { status: MigrationStatusEnum.Applied } },
        },
      },
      {
        updateMany: {
          filter: {
            name: { $in: names },
            status: MigrationStatusEnum.Missing,
            appliedAt: null,
          },
          update: { $set: { status: MigrationStatusEnum.Pending } },
        },
      },
      // Removed from code.
      {
        updateMany: {
          filter: {
            name: { $nin: names },
            status: {
              $in: [MigrationStatusEnum.Applied, MigrationStatusEnum.Failed],
            },
          },
          update: { $set: { status: MigrationStatusEnum.Missing } },
        },
      },
      {
        deleteMany: {
          filter: {
            name: { $nin: names },
            status: MigrationStatusEnum.Pending,
          },
        },
      },
    ]);
  }

  async markApplied(
    name: string,
    info: MigrationRunInfo,
    session?: ClientSession,
  ): Promise<void> {
    await this.objectModel.updateOne(
      { name },
      {
        $set: {
          ...this.runFields(info),
          status: MigrationStatusEnum.Applied,
          appliedAt: new Date(),
          ...(info.userId && { appliedBy: new Types.ObjectId(info.userId) }),
        },
        $unset: { lastError: 1, ...(!info.userId && { appliedBy: 1 }) },
      },
      { session },
    );
  }

  async markReverted(
    name: string,
    info: MigrationRunInfo,
    session?: ClientSession,
  ): Promise<void> {
    await this.objectModel.updateOne(
      { name },
      {
        $set: {
          ...this.runFields(info),
          status: MigrationStatusEnum.Pending,
        },
        $unset: { appliedAt: 1, appliedBy: 1, lastError: 1 },
      },
      { session },
    );
  }

  /** Takes no session: the migration's transaction is already aborted. */
  async markFailed(
    name: string,
    direction: MigrationDirectionEnum,
    error: unknown,
    info: MigrationRunInfo,
  ): Promise<void> {
    const details =
      error instanceof Error ? (error.stack ?? error.message) : String(error);

    await this.objectModel.updateOne(
      { name },
      {
        $set: {
          ...this.runFields(info),
          lastError: details.slice(0, MAX_ERROR_LENGTH),
          // A failed revert leaves the migration applied.
          ...(direction === MigrationDirectionEnum.Up && {
            status: MigrationStatusEnum.Failed,
          }),
        },
      },
    );
  }

  private runFields(info: MigrationRunInfo) {
    return {
      lastRunSource: info.source,
      lastRunAt: new Date(),
      lastDurationMs: info.durationMs,
    };
  }
}
