import { MigrationRunSourceEnum, MigrationStatusEnum } from '../enums/index.js';
import { BaseEntityDto } from './base-entity.dto.js';

export interface MigrationDto extends BaseEntityDto {
  name: string;
  description?: string;
  status: MigrationStatusEnum;
  transactional: boolean;
  reversible: boolean;
  appliedAt?: string;
  appliedBy?: string;
  lastRunSource?: MigrationRunSourceEnum;
  lastRunAt?: string;
  lastDurationMs?: number;
  lastError?: string;
}
