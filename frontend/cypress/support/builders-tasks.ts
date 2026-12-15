import { TaskTypeEnum, type TaskDto } from '@app/contracts';
import { buildBaseEntity } from './builders-common';

export function buildTask(overrides: Partial<TaskDto> = {}): TaskDto {
  return {
    ...buildBaseEntity(),
    active: true,
    type: TaskTypeEnum.CleanAlerts,
    name: 'Clean Alerts',
    cronString: '0 0 * * 0',
    running: false,
    ...overrides,
  };
}
