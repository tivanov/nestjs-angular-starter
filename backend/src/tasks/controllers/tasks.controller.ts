import { TaskMappers } from '../mappers/task.mappers.js';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import { TasksService } from '../services/tasks.service.js';
import { JwtGuard } from '../../auth/guards/jwt.guard.js';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Roles } from 'src/auth/decorators/roles.decorator.js';
import {
  CreateTaskCommand,
  GetTasksQuery,
  UpdateTaskCommand,
  UserRoleEnum,
  TaskDto,
  PagedListDto,
} from '@app/contracts';
import { RolesGuard } from 'src/auth/guards/roles-guard.js';

@Controller('tasks')
@Roles(UserRoleEnum.Admin)
@UseGuards(JwtGuard, RolesGuard)
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly schedulerRegistry: SchedulerRegistry,
  ) {}

  @Post()
  async create(@Body() command: CreateTaskCommand): Promise<string | TaskDto> {
    return TaskMappers.toDto(await this.tasksService.create(command));
  }

  @Get()
  async findAll(@Query() query: GetTasksQuery): Promise<PagedListDto<TaskDto>> {
    return TaskMappers.toDtosPaged(await this.tasksService.get(query));
  }

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<string | TaskDto> {
    return TaskMappers.toDto(await this.tasksService.getByIdLean(id));
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() command: UpdateTaskCommand,
  ): Promise<string | TaskDto> {
    return TaskMappers.toDto(await this.tasksService.update(id, command));
  }

  @Delete(':id')
  async remove(@Param('id') id: string): Promise<string | TaskDto> {
    return TaskMappers.toDto(await this.tasksService.delete(id));
  }

  @Post(':id/start')
  async start(@Param('id') id: string): Promise<void> {
    await this.tasksService.start(id);
  }

  @Post(':id/stop')
  async stop(@Param('id') id: string): Promise<void> {
    await this.tasksService.stop(id);
  }

  @Get(':id/status')
  @Roles(UserRoleEnum.Admin, UserRoleEnum.Manager)
  async getStatus(@Param('id') id: string): Promise<{ isFinished: boolean }> {
    const task = await this.tasksService.expectEntityExists(id);
    return {
      isFinished: task.runOnce && !task.active && !!task.lastRun,
    };
  }
}
