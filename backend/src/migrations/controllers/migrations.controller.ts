import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  GetMigrationPlanQuery,
  MigrateCommand,
  MigrationRunSourceEnum,
  UserRoleEnum,
  MigrationDto,
  MigrationPlanDto,
  MigrationRunResultDto,
} from '@app/contracts';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { JwtGuard } from '../../auth/guards/jwt.guard.js';
import { RolesGuard } from '../../auth/guards/roles-guard.js';
import { LoggedInUser } from '../../shared/decorators/logged-in-user.decorator.js';
import type { User } from '../../users/model/user.model.js';
import { MigrationMappers } from '../mappers/migration.mappers.js';
import { MigrationRunnerService } from '../services/migration-runner.service.js';

@Controller('migrations')
@UseGuards(JwtGuard, RolesGuard)
@Roles(UserRoleEnum.Admin)
export class MigrationsController {
  constructor(
    private readonly migrationRunnerService: MigrationRunnerService,
  ) {}

  @Get()
  async get(): Promise<MigrationDto[]> {
    return MigrationMappers.toDtos(await this.migrationRunnerService.status());
  }

  @Get('plan')
  async plan(@Query() query: GetMigrationPlanQuery): Promise<MigrationPlanDto> {
    return MigrationMappers.toPlanDto(
      await this.migrationRunnerService.plan(query.target),
    );
  }

  /** Responds 200 even when a step failed; `success` in the body says so. */
  @Post('migrate')
  @HttpCode(HttpStatus.OK)
  async migrate(
    @Body() command: MigrateCommand,
    @LoggedInUser() user: User,
  ): Promise<MigrationRunResultDto> {
    return MigrationMappers.toRunResultDto(
      await this.migrationRunnerService.migrate(
        command.target,
        MigrationRunSourceEnum.Admin,
        user?._id?.toString(),
      ),
    );
  }
}
