import { MigrationDirectionEnum } from '../enums/index.js';

export interface MigrationStepResultDto {
  name: string;
  direction: MigrationDirectionEnum;
  success: boolean;
  durationMs: number;
  error?: string;
}

export interface MigrationRunResultDto {
  target: string | null;
  success: boolean;
  steps: MigrationStepResultDto[];
}
