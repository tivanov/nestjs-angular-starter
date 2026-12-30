import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { SystemConfigService } from '../services/system-config.service.js';
import {
  UpdateSystemConfigCommand,
  UserRoleEnum,
  SystemConfigDto,
} from '@app/contracts';
import { Roles } from 'src/auth/decorators/roles.decorator.js';
import { JwtGuard } from 'src/auth/guards/jwt.guard.js';
import { RolesGuard } from 'src/auth/guards/roles-guard.js';
import { SystemConfigMappers } from '../mappers/system-config.mappers.js';

@Controller('system-config')
@Roles(UserRoleEnum.Admin)
@UseGuards(JwtGuard, RolesGuard)
export class SystemConfigController {
  constructor(private readonly systemConfig: SystemConfigService) {}

  @Get()
  async get(): Promise<string | SystemConfigDto> {
    const result = await this.systemConfig.get();
    return SystemConfigMappers.toDto(result);
  }

  @Put()
  async update(
    @Body() command: UpdateSystemConfigCommand,
  ): Promise<string | SystemConfigDto> {
    return SystemConfigMappers.toDto(await this.systemConfig.update(command));
  }
}
