import {
  MigrationDirectionEnum,
  MigrationStatusEnum,
  CircuitBreakerOperationEnum,
  CircuitBreakerStateEnum,
  type CircuitBreakerDto,
  type SystemConfigDto,
  type HealthCheckResultDto,
  type MigrationDto,
  type MigrationPlanDto,
  type MigrationRunResultDto,
} from '@app/contracts';
import { buildBaseEntity } from './builders-common';

export function buildHealth(overrides: Partial<HealthCheckResultDto> = {}): HealthCheckResultDto {
  return {
    status: 'ok',
    info: { mongodb: { status: 'up' } },
    details: { mongodb: { status: 'up' } },
    ...overrides,
  };
}

/** A closed breaker. */
export function buildCircuitBreaker(overrides: Partial<CircuitBreakerDto> = {}): CircuitBreakerDto {
  return {
    ...buildBaseEntity(),
    operation: CircuitBreakerOperationEnum.ExternalApi,
    resourceId: 'payments-api',
    state: CircuitBreakerStateEnum.Closed,
    failureCount: 0,
    failureThreshold: 5,
    lastFailureTime: '2026-01-01T00:00:00.000Z',
    nextAttemptTime: '2026-01-01T00:00:00.000Z',
    resetTimeoutMs: 60000,
    successCount: 0,
    successThreshold: 2,
    lastError: '',
    ...overrides,
  };
}

export function buildSystemConfig(overrides: Partial<SystemConfigDto> = {}): SystemConfigDto {
  return { ...buildBaseEntity(), maintenanceMode: false, announcement: '', ...overrides };
}

export function buildMigration(overrides: Partial<MigrationDto> = {}): MigrationDto {
  return {
    ...buildBaseEntity(),
    name: '20260101000000-first',
    description: 'First migration',
    status: MigrationStatusEnum.Applied,
    transactional: true,
    reversible: true,
    appliedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

export function buildMigrationPlan(overrides: Partial<MigrationPlanDto> = {}): MigrationPlanDto {
  return {
    target: '20260102000000-second',
    steps: [{ name: '20260102000000-second', direction: MigrationDirectionEnum.Up, transactional: true }],
    ...overrides,
  };
}

export function buildMigrationRunResult(overrides: Partial<MigrationRunResultDto> = {}): MigrationRunResultDto {
  return {
    target: '20260102000000-second',
    success: true,
    steps: [{ name: '20260102000000-second', direction: MigrationDirectionEnum.Up, success: true, durationMs: 12 }],
    ...overrides,
  };
}
