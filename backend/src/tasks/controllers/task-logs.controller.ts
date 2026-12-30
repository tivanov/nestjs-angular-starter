import {
  GetTaskLogsQuery,
  UserRoleEnum,
  PagedListDto,
  TaskLogDto,
} from '@app/contracts';
import { TaskLogsService } from '../services/task-logs.service.js';
import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { Roles } from 'src/auth/decorators/roles.decorator.js';
import { JwtGuard } from 'src/auth/guards/jwt.guard.js';
import { RolesGuard } from 'src/auth/guards/roles-guard.js';
import { TaskLogMappers } from '../mappers/task-log.mappers.js';

@Controller('task-logs')
@Roles(UserRoleEnum.Admin)
@UseGuards(JwtGuard, RolesGuard)
export class TaskLogsController {
  constructor(private readonly taskLogsService: TaskLogsService) {}

  @Get()
  async findAll(
    @Query() query: GetTaskLogsQuery,
  ): Promise<PagedListDto<TaskLogDto>> {
    return TaskLogMappers.toDtosPaged(await this.taskLogsService.get(query));
  }

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<string | TaskLogDto> {
    return TaskLogMappers.toDto(
      await this.taskLogsService.expectEntityExists(id),
    );
  }
}
