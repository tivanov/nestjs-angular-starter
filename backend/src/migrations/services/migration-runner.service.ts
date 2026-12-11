import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ModuleRef } from '@nestjs/core';
import { InjectConnection } from '@nestjs/mongoose';
import type { ClientSession, Connection } from 'mongoose';
import {
  ErrorCode,
  MIGRATIONS_INITIAL_TARGET,
  MigrationDirectionEnum,
  MigrationRunSourceEnum,
  MigrationStatusEnum,
} from '@app/contracts';
import { IMigrationsConfig } from '../../../config/model.js';
import { AlertsService } from '../../notifications/services/alerts.service.js';
import { AppBadRequestException } from '../../shared/exceptions/app-bad-request-exception.js';
import { AppNotFoundException } from '../../shared/exceptions/app-not-found-exception.js';
import { DbTransactionsService } from '../../utils/services/db-transactions.service.js';
import { MutexService } from '../../utils/services/mutex.service.js';
import { getMigrationMetadata } from '../core/migration.decorator.js';
import type {
  MigrationClass,
  MigrationContext,
  RegisteredMigration,
} from '../core/migration.interface.js';
import { MIGRATIONS_REGISTRY } from '../core/migrations-registry.token.js';
import { Migration } from '../model/migration.model.js';
import { MIGRATIONS } from '../registry.js';
import { MigrationsService } from './migrations.service.js';

export interface MigrationPlanStep {
  name: string;
  direction: MigrationDirectionEnum;
  transactional: boolean;
  cls: MigrationClass;
}

export interface MigrationPlan {
  target: string | null;
  steps: MigrationPlanStep[];
}

export interface MigrationStepResult {
  name: string;
  direction: MigrationDirectionEnum;
  success: boolean;
  durationMs: number;
  error?: string;
}

export interface MigrationRunResult {
  target: string | null;
  success: boolean;
  steps: MigrationStepResult[];
}

const MUTEX_ID = 'migrations';

const NAME_PATTERN = /^\d{14}-[a-z0-9-]+$/;

const LOCK_RETRY_MS = 2000;

const DEFAULT_LOCK_TIMEOUT_MS = 300_000;

@Injectable()
export class MigrationRunnerService {
  private readonly logger = new Logger(MigrationRunnerService.name);

  private readonly registry: RegisteredMigration[];

  constructor(
    private readonly migrationsService: MigrationsService,
    private readonly mutexService: MutexService,
    private readonly dbTransactionsService: DbTransactionsService,
    private readonly alertsService: AlertsService,
    private readonly configService: ConfigService,
    private readonly moduleRef: ModuleRef,
    @InjectConnection() private readonly connection: Connection,
    @Optional()
    @Inject(MIGRATIONS_REGISTRY)
    classes: MigrationClass[] = MIGRATIONS,
  ) {
    // A broken registry fails the boot.
    this.registry = this.validateRegistry(classes);
  }

  /** Every known migration, ordered by name. */
  async status(): Promise<Migration[]> {
    await this.migrationsService.syncRegistry(this.registry);
    return this.migrationsService.getAllOrdered();
  }

  /** The steps `migrate(target)` would run, without running them. */
  async plan(target?: string | null): Promise<MigrationPlan> {
    return this.buildPlan(await this.status(), target);
  }

  /**
   * Moves the database to `target`. A failing step stops the run and is reported
   * in the result; invalid plans and a held lock throw.
   */
  async migrate(
    target: string | null | undefined,
    source: MigrationRunSourceEnum,
    userId?: string,
  ): Promise<MigrationRunResult> {
    return this.mutexService.execWithMutex(MUTEX_ID, async () => {
      const plan = this.buildPlan(await this.status(), target);
      const results: MigrationStepResult[] = [];

      for (const step of plan.steps) {
        const result = await this.runStep(step, source, userId);
        results.push(result);

        if (!result.success) {
          await this.raiseAlert(result, source);
          break;
        }
      }

      return {
        target: plan.target,
        success: results.every((result) => result.success),
        steps: results,
      };
    });
  }

  /** Applies everything pending, waiting while another process holds the lock. */
  async runOnStartup(): Promise<MigrationRunResult> {
    const config = this.configService.get<IMigrationsConfig>('migrations');
    const timeoutMs = config?.startupLockTimeoutMs ?? DEFAULT_LOCK_TIMEOUT_MS;
    const deadline = Date.now() + timeoutMs;

    for (;;) {
      try {
        return await this.migrate(undefined, MigrationRunSourceEnum.Startup);
      } catch (error) {
        if (!this.isMutexLocked(error) || Date.now() >= deadline) {
          throw error;
        }

        this.logger.log('Waiting for another process to finish migrating');
        await new Promise((resolve) => setTimeout(resolve, LOCK_RETRY_MS));
      }
    }
  }

  private validateRegistry(classes: MigrationClass[]): RegisteredMigration[] {
    const fail = (details: string): never => {
      throw new Error(`${ErrorCode.MIGRATION_REGISTRY_INVALID}: ${details}`);
    };

    let previous = '';

    return classes.map((cls) => {
      const metadata = getMigrationMetadata(cls);
      if (!metadata) {
        fail(`${cls.name} is not decorated with @MigrationScript`);
      }

      const { name, description, transactional } = metadata;
      if (!NAME_PATTERN.test(name)) {
        fail(`"${name}" does not match YYYYMMDDHHmmss-kebab-case`);
      }

      if (name === previous) {
        fail(`"${name}" is registered twice`);
      }

      if (name < previous) {
        fail(`"${name}" must be listed before "${previous}"`);
      }

      previous = name;

      return {
        name,
        description,
        transactional,
        reversible: typeof cls.prototype.down === 'function',
        cls,
      };
    });
  }

  private buildPlan(rows: Migration[], target?: string | null): MigrationPlan {
    const isLatest = target === undefined || target === null;
    const resolved = isLatest ? (this.registry.at(-1)?.name ?? null) : target;

    if (
      !isLatest &&
      target !== MIGRATIONS_INITIAL_TARGET &&
      !this.findRegistered(target)
    ) {
      throw new AppNotFoundException(
        ErrorCode.MIGRATION_NOT_FOUND,
        `Migration "${target}" not found`,
      );
    }

    this.expectNoAppliedMissing(rows);

    // With target "latest" nothing registered is newer than the target, so this is empty.
    const reverts = this.buildReverts(rows, resolved);

    const statusByName = new Map(rows.map((row) => [row.name, row.status]));
    const applies = this.registry
      .filter((entry) => {
        const status = statusByName.get(entry.name);
        return (
          entry.name <= resolved &&
          (status === MigrationStatusEnum.Pending ||
            status === MigrationStatusEnum.Failed)
        );
      })
      .map((entry) => this.toStep(entry, MigrationDirectionEnum.Up));

    return { target: resolved, steps: [...reverts, ...applies] };
  }

  /**
   * The database is ahead of this build when a migration it applied is no longer in the code.
   * Refuse every run, startup included: roll migrations back with the build that has them
   * before deploying older code.
   */
  private expectNoAppliedMissing(rows: Migration[]): void {
    const names = rows
      .filter(
        (row) =>
          // A missing row without `appliedAt` only ever failed to apply.
          row.status === MigrationStatusEnum.Missing && !!row.appliedAt,
      )
      .map((row) => row.name);

    if (names.length > 0) {
      throw new AppBadRequestException(
        ErrorCode.MIGRATION_MISSING,
        `Applied migrations are missing from this build: ${names.join(', ')}. ` +
          'Roll them back with the build that contains them before deploying this one.',
      );
    }
  }

  /** Throws before anything runs if any of the reverts is impossible. */
  private buildReverts(rows: Migration[], target: string): MigrationPlanStep[] {
    return rows
      .filter(
        (row) =>
          row.name > target &&
          (row.status === MigrationStatusEnum.Applied ||
            // A missing row without `appliedAt` only ever failed to apply.
            (row.status === MigrationStatusEnum.Missing && !!row.appliedAt)),
      )
      .sort((a, b) => (a.name < b.name ? 1 : -1))
      .map((row) => {
        const entry = this.findRegistered(row.name);
        if (!entry) {
          throw new AppBadRequestException(
            ErrorCode.MIGRATION_MISSING,
            `Cannot revert "${row.name}": it no longer exists in code`,
          );
        }

        if (!entry.reversible) {
          throw new AppBadRequestException(
            ErrorCode.MIGRATION_IRREVERSIBLE,
            `Cannot revert "${row.name}": it has no down()`,
          );
        }

        return this.toStep(entry, MigrationDirectionEnum.Down);
      });
  }

  private findRegistered(name: string): RegisteredMigration | undefined {
    return this.registry.find((entry) => entry.name === name);
  }

  private toStep(
    entry: RegisteredMigration,
    direction: MigrationDirectionEnum,
  ): MigrationPlanStep {
    const { name, transactional, cls } = entry;
    return { name, direction, transactional, cls };
  }

  private async runStep(
    step: MigrationPlanStep,
    source: MigrationRunSourceEnum,
    userId?: string,
  ): Promise<MigrationStepResult> {
    const { name, direction } = step;
    const startedAt = performance.now();
    const elapsed = () => Math.round(performance.now() - startedAt);

    this.logger.log(`Running ${name} ${direction}`);

    try {
      const migration = new step.cls();
      const ctx = this.createContext(name, source);

      // The row is updated in the same session, so data and state commit together.
      const run = async (session?: ClientSession) => {
        ctx.session = session;
        await migration[direction](ctx);

        const info = { source, userId, durationMs: elapsed() };
        if (direction === MigrationDirectionEnum.Up) {
          await this.migrationsService.markApplied(name, info, session);
        } else {
          await this.migrationsService.markReverted(name, info, session);
        }
      };

      if (step.transactional) {
        await this.dbTransactionsService.exec(run);
      } else {
        await run();
      }

      const durationMs = elapsed();
      this.logger.log(`Finished ${name} ${direction} in ${durationMs} ms`);
      return { name, direction, success: true, durationMs };
    } catch (error) {
      const durationMs = elapsed();
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `${name} ${direction} failed: ${message}`,
        error instanceof Error ? error.stack : undefined,
      );

      try {
        await this.migrationsService.markFailed(name, direction, error, {
          source,
          userId,
          durationMs,
        });
      } catch (markError) {
        this.logger.error(`Could not record the failure of ${name}`, markError);
      }

      return { name, direction, success: false, durationMs, error: message };
    }
  }

  private createContext(
    name: string,
    source: MigrationRunSourceEnum,
  ): MigrationContext {
    return {
      connection: this.connection,
      db: this.connection.db,
      collection: (collectionName) =>
        this.connection.db.collection(collectionName),
      get: (token) => this.moduleRef.get(token, { strict: false }),
      logger: new Logger(`Migration:${name}`),
      source,
    };
  }

  private async raiseAlert(
    result: MigrationStepResult,
    source: MigrationRunSourceEnum,
  ): Promise<void> {
    const { name, direction, error } = result;

    try {
      await this.alertsService.error(
        `Migration ${name} ${direction} failed (${source})`,
        JSON.stringify({ name, direction, source, error }),
      );
    } catch (alertError) {
      // Alerting must never hide the original failure.
      this.logger.error('Could not raise the migration alert', alertError);
    }
  }

  private isMutexLocked(error: unknown): boolean {
    if (!(error instanceof AppBadRequestException)) {
      return false;
    }

    const response = error.getResponse() as { code?: string };
    return response.code === ErrorCode.MUTEX_LOCKED;
  }
}
