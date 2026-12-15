import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MigrationDirectionEnum, MigrationRunSourceEnum } from '@app/contracts';
import { Migration } from '../model/migration.model.js';
import { MigrationsService } from './migrations.service.js';

const NAME = '20260101000000-first';

describe('MigrationsService', () => {
  let service: MigrationsService;
  const mockModel = {
    init: vi.fn().mockResolvedValue(undefined),
    bulkWrite: vi.fn(),
    updateOne: vi.fn(),
  };
  const inputInfo = { source: MigrationRunSourceEnum.Cli, durationMs: 5 };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        MigrationsService,
        { provide: getModelToken(Migration.name), useValue: mockModel },
      ],
    }).compile();
    service = moduleRef.get(MigrationsService);
  });

  describe('syncRegistry', () => {
    const syncOps = async () => {
      await service.syncRegistry([
        {
          name: NAME,
          description: 'First',
          transactional: true,
          reversible: false,
          cls: class {
            async up() {}
          },
        },
      ]);
      return mockModel.bulkWrite.mock.calls[0][0];
    };

    it('waits for the collection to be ready before writing to it', async () => {
      await syncOps();

      expect(mockModel.init.mock.invocationCallOrder[0]).toBeLessThan(
        mockModel.bulkWrite.mock.invocationCallOrder[0],
      );
    });

    it('upserts every registry entry, inserting it as pending', async () => {
      const actual = await syncOps();

      expect(actual[0]).toEqual({
        updateOne: {
          filter: { name: NAME },
          update: {
            $set: {
              description: 'First',
              transactional: true,
              reversible: false,
            },
            $setOnInsert: { status: 'pending' },
          },
          upsert: true,
        },
      });
    });

    it('restores a re-added row according to whether it was applied', async () => {
      const actual = await syncOps();

      expect(actual).toContainEqual({
        updateMany: {
          filter: {
            name: { $in: [NAME] },
            status: 'missing',
            appliedAt: { $ne: null },
          },
          update: { $set: { status: 'applied' } },
        },
      });
      expect(actual).toContainEqual({
        updateMany: {
          filter: {
            name: { $in: [NAME] },
            status: 'missing',
            appliedAt: null,
          },
          update: { $set: { status: 'pending' } },
        },
      });
    });

    it('marks applied or failed rows that left the code as missing', async () => {
      const actual = await syncOps();

      expect(actual).toContainEqual({
        updateMany: {
          filter: {
            name: { $nin: [NAME] },
            status: { $in: ['applied', 'failed'] },
          },
          update: { $set: { status: 'missing' } },
        },
      });
    });

    it('deletes pending rows that left the code', async () => {
      const actual = await syncOps();

      expect(actual).toContainEqual({
        deleteMany: {
          filter: { name: { $nin: [NAME] }, status: 'pending' },
        },
      });
    });
  });

  describe('markFailed', () => {
    it('marks a failed apply as failed and truncates the error', async () => {
      await service.markFailed(
        NAME,
        MigrationDirectionEnum.Up,
        new Error('x'.repeat(5000)),
        inputInfo,
      );

      const actual = mockModel.updateOne.mock.calls[0][1].$set;
      expect(actual.status).toBe('failed');
      expect(actual.lastError).toHaveLength(4000);
    });

    it('leaves the status alone when a revert fails', async () => {
      await service.markFailed(
        NAME,
        MigrationDirectionEnum.Down,
        new Error('boom'),
        inputInfo,
      );

      const actual = mockModel.updateOne.mock.calls[0][1].$set;
      expect(actual.status).toBeUndefined();
      expect(actual.lastError).toContain('boom');
    });
  });
});
