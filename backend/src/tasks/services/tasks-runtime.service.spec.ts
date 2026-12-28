import { TaskTypeEnum } from '@app/contracts';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { createMockConfigService } from '../../../test/support/mocks/config.mock.js';
import { TaskImplementations } from '../implementations/task-implementations.js';
import { Task } from '../model/task.model.js';
import { TaskLogsService } from './task-logs.service.js';
import { TasksRuntimeService } from './tasks-runtime.service.js';
import { TasksService } from './tasks.service.js';

describe('TasksRuntimeService', () => {
  let runtime: TasksRuntimeService;
  let registry: SchedulerRegistry;
  let inputTask: Task;
  let mockRunner: ReturnType<
    typeof vi.fn<ReturnType<typeof TaskImplementations.get>>
  >;
  const mockTasks = {
    afterRun: vi.fn(),
    getByIdLean: vi.fn(),
    setRunning: vi.fn(),
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));
    vi.resetAllMocks();
    mockRunner = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(TaskImplementations, 'get').mockReturnValue(mockRunner);

    const module = await Test.createTestingModule({
      providers: [
        TasksRuntimeService,
        SchedulerRegistry,
        { provide: ConfigService, useValue: createMockConfigService() },
        { provide: TasksService, useValue: mockTasks },
        { provide: TaskLogsService, useValue: { error: vi.fn() } },
      ],
    }).compile();
    runtime = module.get(TasksRuntimeService);
    registry = module.get(SchedulerRegistry);
    inputTask = {
      _id: new Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
      active: true,
      runImmediately: false,
      runOnce: false,
      type: TaskTypeEnum.CleanAlerts,
      name: 'Clean Alerts',
      cronString: '* * * * * *',
      params: '{"mode":"delete"}',
    };
  });

  afterEach(() => {
    for (const id of registry.getCronJobs().keys()) {
      registry.deleteCronJob(id);
    }

    for (const id of registry.getTimeouts()) {
      registry.deleteTimeout(id);
    }

    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('supplies edited parameters to the next tick of the existing job', async () => {
    mockTasks.getByIdLean.mockResolvedValue(inputTask);
    runtime.run(inputTask);
    await vi.advanceTimersByTimeAsync(1000);

    const updatedTask = { ...inputTask, params: '{"mode":"report-only"}' };
    mockTasks.getByIdLean.mockResolvedValue(updatedTask);

    await vi.advanceTimersByTimeAsync(1000);

    expect(mockRunner).toHaveBeenNthCalledWith(1, inputTask, expect.anything());
    expect(mockRunner).toHaveBeenNthCalledWith(
      2,
      updatedTask,
      expect.anything(),
    );
  });

  it('supplies edited parameters when a pending one-shot task fires', async () => {
    const inputOneShot = { ...inputTask, runOnce: true, timeout: 1000 };
    runtime.run(inputOneShot);
    const updatedTask = { ...inputOneShot, params: '{"mode":"report-only"}' };
    mockTasks.getByIdLean.mockResolvedValue(updatedTask);

    await vi.advanceTimersByTimeAsync(1000);

    expect(mockRunner).toHaveBeenCalledWith(updatedTask, expect.anything());
  });

  it.each(['inactive', 'deleted'])(
    'skips a task that is %s at execution time',
    async (state) => {
      mockTasks.getByIdLean.mockResolvedValue(
        state === 'inactive' ? { ...inputTask, active: false } : null,
      );
      runtime.run(inputTask);

      await vi.advanceTimersByTimeAsync(1000);

      expect(mockRunner).not.toHaveBeenCalled();
      expect(mockTasks.setRunning).not.toHaveBeenCalled();
      expect(mockTasks.afterRun).not.toHaveBeenCalled();
      expect(registry.doesExist('cron', inputTask._id.toHexString())).toBe(
        false,
      );
    },
  );
});
