import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { IMigrationsConfig } from '../../config/model.js';
import { AppModule } from '../app.module.js';
import { MigrationRunnerService } from '../migrations/services/migration-runner.service.js';

/** Runs in the cluster primary, before any worker is forked. Throws on failure. */
export async function runStartupMigrations(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'warn', 'error', 'fatal'],
    // Let the caller log the error and exit, instead of aborting here.
    abortOnError: false,
  });

  try {
    const config = app.get(ConfigService).get<IMigrationsConfig>('migrations');
    const runner = app.get(MigrationRunnerService);

    if (!config?.runOnStartup) {
      // Still sync the rows so the admin page lists them.
      await runner.status();
      return;
    }

    const result = await runner.runOnStartup();
    if (!result.success) {
      const failed = result.steps.find((step) => !step.success);
      throw new Error(`Migration failed: ${failed.name}: ${failed.error}`);
    }

    Logger.log(`Migrations: ${result.steps.length} step(s) applied`);
  } finally {
    await app.close();
  }
}
