import { Types } from 'mongoose';
import { MigrationRunSourceEnum, MigrationStatusEnum } from '@app/contracts';
import { MigrationMappers } from './migration.mappers.js';

describe('MigrationMappers', () => {
  it('maps a row to a DTO with string ids and ISO dates', () => {
    const inputId = new Types.ObjectId();
    const inputUserId = new Types.ObjectId();
    const inputDate = new Date('2026-01-02T03:04:05.000Z');

    const actual = MigrationMappers.toDto({
      _id: inputId,
      createdAt: inputDate,
      updatedAt: inputDate,
      name: '20260101000000-first',
      description: 'First',
      status: MigrationStatusEnum.Applied,
      transactional: false,
      reversible: true,
      appliedAt: inputDate,
      appliedBy: inputUserId,
      lastRunSource: MigrationRunSourceEnum.Admin,
      lastRunAt: inputDate,
      lastDurationMs: 12,
    });

    const expectedDate = '2026-01-02T03:04:05.000Z';
    expect(actual).toEqual({
      id: inputId.toHexString(),
      createdAt: expectedDate,
      updatedAt: expectedDate,
      name: '20260101000000-first',
      description: 'First',
      status: MigrationStatusEnum.Applied,
      transactional: false,
      reversible: true,
      appliedAt: expectedDate,
      appliedBy: inputUserId.toHexString(),
      lastRunSource: MigrationRunSourceEnum.Admin,
      lastRunAt: expectedDate,
      lastDurationMs: 12,
      lastError: undefined,
    });
  });
});
