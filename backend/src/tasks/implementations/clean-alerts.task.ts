import { ModuleRef } from '@nestjs/core';
import { Task } from '../model/task.model.js';
import { Logger } from '@nestjs/common';
import { TaskLogsService } from '../services/task-logs.service.js';
import { AlertsService } from 'src/notifications/services/alerts.service.js';

export class CleanAlertsTask {
  private static readonly logger = new Logger(CleanAlertsTask.name);

  private static isRunning = false;

  public static async run(task: Task, moduleRef: ModuleRef): Promise<void> {
    const log = moduleRef.get(TaskLogsService, { strict: false });
    const alerts = moduleRef.get(AlertsService, { strict: false });

    if (CleanAlertsTask.isRunning) {
      log.debug(task.type, `Task ${task.name} is already running`);
      return;
    }

    CleanAlertsTask.isRunning = true;

    try {
      log.debug(task.type, `Running task ${task.name}`);
      await alerts.clean();
    } catch (error) {
      log.error(task.type, `Error running task ${task.name}`, error);
    } finally {
      CleanAlertsTask.isRunning = false;
    }
  }
}
