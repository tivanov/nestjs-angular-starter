import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { UtilsModule } from '../utils/utils.module.js';
import { MigrationsController } from './controllers/migrations.controller.js';
import { MIGRATIONS_REGISTRY } from './core/migrations-registry.token.js';
import { Migration, MigrationSchema } from './model/migration.model.js';
import { MIGRATIONS } from './registry.js';
import { MigrationRunnerService } from './services/migration-runner.service.js';
import { MigrationsService } from './services/migrations.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Migration.name, schema: MigrationSchema },
    ]),
    UtilsModule,
    forwardRef(() => NotificationsModule),
  ],
  controllers: [MigrationsController],
  providers: [
    MigrationsService,
    MigrationRunnerService,
    { provide: MIGRATIONS_REGISTRY, useValue: MIGRATIONS },
  ],
  exports: [MigrationRunnerService, MigrationsService],
})
export class MigrationsModule {}
