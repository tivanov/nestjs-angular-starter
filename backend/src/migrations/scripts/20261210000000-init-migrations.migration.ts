import { MigrationScript } from '../core/migration.decorator.js';
import type {
  IMigration,
  MigrationContext,
} from '../core/migration.interface.js';

@MigrationScript({
  name: '20261210000000-init-migrations',
  description: 'Baseline: migrations system installed',
})
export class InitMigrations20261210000000 implements IMigration {
  async up(ctx: MigrationContext): Promise<void> {
    ctx.logger.log('Baseline applied');
  }

  async down(ctx: MigrationContext): Promise<void> {
    ctx.logger.log('Baseline reverted');
  }
}
