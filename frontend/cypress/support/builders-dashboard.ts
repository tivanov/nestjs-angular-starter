import type { AlertDto, LoginRecordsSummaryDto, UsersTilesDto } from '@app/contracts';
import { AlertTypeEnum } from '@app/contracts';
import { buildId } from './builders-common';

export function buildUsersTiles(overrides: Partial<UsersTilesDto> = {}): UsersTilesDto {
  return { totalUsers: 28, newUsersToday: 2, totalInactive: 1, ...overrides };
}

export function buildLoginRecordsSummary(
  overrides: Partial<LoginRecordsSummaryDto> = {},
): LoginRecordsSummaryDto {
  return { label: 'Chrome', count: 5, ...overrides };
}

export function buildAlert(overrides: Partial<AlertDto> = {}): AlertDto {
  return {
    id: buildId(),
    createdAt: '2026-01-01T00:00:00.000Z',
    type: Object.values(AlertTypeEnum)[0],
    message: 'Something happened',
    isRead: false,
    ...overrides,
  };
}
