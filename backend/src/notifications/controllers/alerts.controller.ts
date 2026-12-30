import {
  Controller,
  UseGuards,
  Query,
  Get,
  Patch,
  Param,
} from '@nestjs/common';
import { JwtGuard } from '../../auth/guards/jwt.guard.js';
import {
  GetAlertsQuery,
  UserRoleEnum,
  PagedListDto,
  AlertDto,
} from '@app/contracts';
import { RolesGuard } from 'src/auth/guards/roles-guard.js';
import { Roles } from 'src/auth/decorators/roles.decorator.js';
import { AlertsService } from '../services/alerts.service.js';
import { AlertMappers } from '../mappers/alert.mappers.js';

@Controller('alerts')
@UseGuards(JwtGuard, RolesGuard)
@Roles(UserRoleEnum.Admin)
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get()
  public async get(
    @Query() query: GetAlertsQuery,
  ): Promise<PagedListDto<AlertDto>> {
    return AlertMappers.toDtosPaged(await this.alertsService.get(query));
  }

  @Patch(':id/dismiss')
  public async dismiss(@Param('id') id: string): Promise<string | AlertDto> {
    return AlertMappers.toDto(await this.alertsService.dismiss(id));
  }

  @Patch('dismiss-all')
  public async dismissAll(): Promise<void> {
    await this.alertsService.dismissAll();
  }
}
