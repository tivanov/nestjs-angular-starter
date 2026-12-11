import { MigrationDirectionEnum } from '../enums/index.js';

export interface MigrationPlanStepDto {
  name: string;
  direction: MigrationDirectionEnum;
  transactional: boolean;
}

export interface MigrationPlanDto {
  target: string | null;
  steps: MigrationPlanStepDto[];
}
