import { Types } from 'mongoose';
import {
  MigrationDto,
  MigrationPlanDto,
  MigrationRunResultDto,
} from '@app/contracts';
import { BaseMapper } from '../../shared/base/base-mapper.js';
import { Migration } from '../model/migration.model.js';
import type {
  MigrationPlan,
  MigrationRunResult,
} from '../services/migration-runner.service.js';

export class MigrationMappers extends BaseMapper {
  public static toDto(
    source: Migration | Types.ObjectId,
  ): MigrationDto | string {
    if (!this.isValidDocument(source)) {
      return BaseMapper.objectIdToString(source);
    }

    const doc = source as Migration;

    return {
      id: doc._id.toHexString(),
      createdAt: doc.createdAt?.toISOString(),
      updatedAt: doc.updatedAt?.toISOString(),
      name: doc.name,
      description: doc.description,
      status: doc.status,
      transactional: doc.transactional ?? true,
      reversible: doc.reversible ?? false,
      appliedAt: doc.appliedAt?.toISOString(),
      appliedBy: BaseMapper.objectIdToString(doc.appliedBy),
      lastRunSource: doc.lastRunSource,
      lastRunAt: doc.lastRunAt?.toISOString(),
      lastDurationMs: doc.lastDurationMs,
      lastError: doc.lastError,
    };
  }

  public static toDtos(source: Migration[]): MigrationDto[] {
    if (!this.isValidArray(source)) {
      return null;
    }

    return source.map((doc) => MigrationMappers.toDto(doc) as MigrationDto);
  }

  public static toPlanDto(source: MigrationPlan): MigrationPlanDto {
    return {
      target: source.target,
      steps: source.steps.map(({ name, direction, transactional }) => ({
        name,
        direction,
        transactional,
      })),
    };
  }

  public static toRunResultDto(
    source: MigrationRunResult,
  ): MigrationRunResultDto {
    return {
      target: source.target,
      success: source.success,
      steps: source.steps.map((step) => ({ ...step })),
    };
  }
}
