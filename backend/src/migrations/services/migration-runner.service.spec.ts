import type { ConfigService } from '@nestjs/config';
import type { ModuleRef } from '@nestjs/core';
import type { Connection } from 'mongoose';
import {
  ErrorCode,
  MigrationDirectionEnum,
  MigrationRunSourceEnum,
  MigrationStatusEnum,
} from '@app/contracts';
import { AppBadRequestException } from '../../shared/exceptions/app-bad-request-exception.js';
import { MigrationScript } from '../core/migration.decorator.js';
import type {
  MigrationClass,
  MigrationContext,
} from '../core/migration.interface.js';
import { MigrationRunnerService } from './migration-runner.service.js';

const FIRST = '20260101000000-first';
const SECOND = '20260102000000-second';
const THIRD = '20260103000000-third';

const calls: string[] = [];
let seenSession: unknown;

@MigrationScript({ name: FIRST })
class First {
  async up(ctx: MigrationContext) {
    seenSession = ctx.session;
    calls.push('first:up');
  }

  async down() {
    calls.push('first:down');
  }
}

@MigrationScript({ name: SECOND, transactional: false })
class Second {
  async up(ctx: MigrationContext) {
    seenSession = ctx.session;
    calls.push('second:up');
  }

  async down() {
    calls.push('second:down');
  }
}

@MigrationScript({ name: THIRD })
class Third {
  async up() {
    calls.push('third:up');
  }

  async down() {
    calls.push('third:down');
  }
}

@MigrationScript({ name: SECOND })
class Irreversible {
  async up() {
    calls.push('irreversible:up');
  }
}

@MigrationScript({ name: SECOND })
class Failing {
  async up() {
    throw new Error('boom');
  }
}

@MigrationScript({ name: 'bad-name' })
class BadName {
  async up() {}
}

class Undecorated {
  async up() {}
}

const row = (
  name: string,
  status: MigrationStatusEnum,
  appliedAt = status === MigrationStatusEnum.Applied ? new Date() : undefined,
) => ({ name, status, appliedAt });

const applied = (name: string) => row(name, MigrationStatusEnum.Applied);

const pending = (name: string) => row(name, MigrationStatusEnum.Pending);

describe('MigrationRunnerService', () => {
  const fakeSession = { id: 'session' };
  const mockMigrationsService = {
    syncRegistry: vi.fn(),
    getAllOrdered: vi.fn(),
    markApplied: vi.fn(),
    markReverted: vi.fn(),
    markFailed: vi.fn(),
  };
  const mockMutexService = {
    execWithMutex: vi.fn((_id: string, fn: () => Promise<unknown>) => fn()),
  };
  const mockDbTransactionsService = {
    exec: vi.fn((fn: (session: unknown) => unknown) => fn(fakeSession)),
  };
  const mockAlertsService = { error: vi.fn() };
  const mockConfigService = {
    get: vi.fn(() => ({ runOnStartup: true, startupLockTimeoutMs: 5000 })),
  };

  const createRunner = (registry: MigrationClass[]) =>
    new MigrationRunnerService(
      mockMigrationsService as any,
      mockMutexService as any,
      mockDbTransactionsService as any,
      mockAlertsService as any,
      mockConfigService as unknown as ConfigService,
      {} as ModuleRef,
      {} as Connection,
      registry,
    );

  const givenRows = (...rows: ReturnType<typeof row>[]) =>
    mockMigrationsService.getAllOrdered.mockResolvedValue(rows);

  const toSummary = (steps: { name: string; direction: string }[]) =>
    steps.map((step) => `${step.direction} ${step.name}`);

  beforeEach(() => {
    vi.clearAllMocks();
    calls.length = 0;
    seenSession = undefined;
  });

  describe('plan', () => {
    it('applies everything in ascending order on an empty database', async () => {
      givenRows(pending(FIRST), pending(SECOND), pending(THIRD));

      const actual = await createRunner([First, Second, Third]).plan();

      expect(actual.target).toBe(THIRD);
      expect(toSummary(actual.steps)).toEqual([
        `up ${FIRST}`,
        `up ${SECOND}`,
        `up ${THIRD}`,
      ]);
    });

    it('reverts newer migrations before applying pending ones up to the target', async () => {
      givenRows(pending(FIRST), applied(SECOND), applied(THIRD));

      const actual = await createRunner([First, Second, Third]).plan(FIRST);

      expect(toSummary(actual.steps)).toEqual([
        `down ${THIRD}`,
        `down ${SECOND}`,
        `up ${FIRST}`,
      ]);
    });

    it('reverts everything for target "0"', async () => {
      givenRows(applied(FIRST), applied(SECOND), applied(THIRD));

      const actual = await createRunner([First, Second, Third]).plan('0');

      expect(toSummary(actual.steps)).toEqual([
        `down ${THIRD}`,
        `down ${SECOND}`,
        `down ${FIRST}`,
      ]);
    });

    it('rejects an unknown target', async () => {
      givenRows(pending(FIRST));

      const actual = createRunner([First]).plan('20990101000000-nope');

      await expect(actual).rejects.toMatchObject({
        response: { code: ErrorCode.MIGRATION_NOT_FOUND },
      });
    });

    it('refuses to revert through an irreversible migration before running anything', async () => {
      givenRows(applied(FIRST), applied(SECOND), applied(THIRD));

      const actual = createRunner([First, Irreversible, Third]).migrate(
        '0',
        MigrationRunSourceEnum.Admin,
      );

      await expect(actual).rejects.toMatchObject({
        response: { code: ErrorCode.MIGRATION_IRREVERSIBLE },
      });
      expect(calls).toEqual([]);
    });

    it('refuses to revert through a missing migration', async () => {
      givenRows(
        applied(FIRST),
        row(SECOND, MigrationStatusEnum.Missing, new Date()),
      );

      const actual = createRunner([First]).plan('0');

      await expect(actual).rejects.toMatchObject({
        response: { code: ErrorCode.MIGRATION_MISSING },
      });
    });

    it('ignores a missing migration that was never applied', async () => {
      givenRows(applied(FIRST), row(SECOND, MigrationStatusEnum.Missing));

      const actual = await createRunner([First]).plan('0');

      expect(toSummary(actual.steps)).toEqual([`down ${FIRST}`]);
    });

    it('refuses to migrate to latest when an applied migration is missing', async () => {
      givenRows(
        pending(FIRST),
        row(SECOND, MigrationStatusEnum.Missing, new Date()),
      );

      const actual = createRunner([First]).plan(null);

      await expect(actual).rejects.toMatchObject({
        response: { code: ErrorCode.MIGRATION_MISSING },
      });
    });

    it('refuses any target when an applied migration is missing', async () => {
      givenRows(
        row(FIRST, MigrationStatusEnum.Missing, new Date()),
        applied(SECOND),
      );

      const actual = createRunner([Second]).plan(SECOND);

      await expect(actual).rejects.toMatchObject({
        response: { code: ErrorCode.MIGRATION_MISSING },
      });
    });

    it('includes an older pending migration merged after newer ones were applied', async () => {
      givenRows(applied(FIRST), pending(SECOND), applied(THIRD));

      const actual = await createRunner([First, Second, Third]).plan();

      expect(toSummary(actual.steps)).toEqual([`up ${SECOND}`]);
    });

    it('retries a failed migration', async () => {
      givenRows(row(FIRST, MigrationStatusEnum.Failed));

      const actual = await createRunner([First]).plan();

      expect(toSummary(actual.steps)).toEqual([`up ${FIRST}`]);
    });
  });

  describe('migrate', () => {
    it('runs a transactional step inside exec and marks it applied in the same session', async () => {
      givenRows(pending(FIRST));

      const actual = await createRunner([First]).migrate(
        undefined,
        MigrationRunSourceEnum.Admin,
        'user-id',
      );

      expect(actual.success).toBe(true);
      expect(mockMutexService.execWithMutex).toHaveBeenCalledWith(
        'migrations',
        expect.any(Function),
      );
      expect(mockDbTransactionsService.exec).toHaveBeenCalledTimes(1);
      expect(seenSession).toBe(fakeSession);
      expect(mockMigrationsService.markApplied).toHaveBeenCalledWith(
        FIRST,
        expect.objectContaining({
          source: MigrationRunSourceEnum.Admin,
          userId: 'user-id',
        }),
        fakeSession,
      );
    });

    it('runs a non-transactional step without exec', async () => {
      givenRows(pending(SECOND));

      await createRunner([Second]).migrate(
        undefined,
        MigrationRunSourceEnum.Cli,
      );

      expect(calls).toEqual(['second:up']);
      expect(mockDbTransactionsService.exec).not.toHaveBeenCalled();
      expect(seenSession).toBeUndefined();
      expect(mockMigrationsService.markApplied).toHaveBeenCalledWith(
        SECOND,
        expect.anything(),
        undefined,
      );
    });

    it('marks a reverted step', async () => {
      givenRows(applied(FIRST));

      await createRunner([First]).migrate('0', MigrationRunSourceEnum.Admin);

      expect(calls).toEqual(['first:down']);
      expect(mockMigrationsService.markReverted).toHaveBeenCalledWith(
        FIRST,
        expect.anything(),
        fakeSession,
      );
    });

    it('stops at the first failure, records it and raises an alert', async () => {
      givenRows(pending(FIRST), pending(SECOND), pending(THIRD));

      const actual = await createRunner([First, Failing, Third]).migrate(
        undefined,
        MigrationRunSourceEnum.Startup,
      );

      expect(actual.success).toBe(false);
      expect(actual.steps).toHaveLength(2);
      expect(actual.steps[1]).toMatchObject({
        name: SECOND,
        success: false,
        error: 'boom',
      });
      expect(calls).toEqual(['first:up']);
      expect(mockMigrationsService.markFailed).toHaveBeenCalledWith(
        SECOND,
        MigrationDirectionEnum.Up,
        expect.any(Error),
        expect.objectContaining({ source: MigrationRunSourceEnum.Startup }),
      );
      expect(mockAlertsService.error).toHaveBeenCalledWith(
        `Migration ${SECOND} up failed (startup)`,
        expect.stringContaining('boom'),
      );
    });

    it('still reports the failure when the alert cannot be created', async () => {
      givenRows(pending(SECOND));
      mockAlertsService.error.mockRejectedValueOnce(new Error('db down'));

      const actual = await createRunner([Failing]).migrate(
        undefined,
        MigrationRunSourceEnum.Admin,
      );

      expect(actual.steps[0].error).toBe('boom');
    });
  });

  describe('runOnStartup', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    const lockedError = () =>
      new AppBadRequestException(ErrorCode.MUTEX_LOCKED);

    it('retries while another process holds the lock', async () => {
      vi.useFakeTimers();
      givenRows(pending(FIRST));
      mockMutexService.execWithMutex.mockRejectedValueOnce(lockedError());

      const actual = createRunner([First]).runOnStartup();
      await vi.advanceTimersByTimeAsync(2000);

      await expect(actual).resolves.toMatchObject({ success: true });
      expect(mockMutexService.execWithMutex).toHaveBeenCalledTimes(2);
    });

    it('gives up after the configured timeout', async () => {
      vi.useFakeTimers();
      mockMutexService.execWithMutex.mockRejectedValue(lockedError());

      const actual = expect(
        createRunner([First]).runOnStartup(),
      ).rejects.toMatchObject({
        response: { code: ErrorCode.MUTEX_LOCKED },
      });
      await vi.advanceTimersByTimeAsync(8000);

      await actual;
      mockMutexService.execWithMutex.mockImplementation((_id, fn) => fn());
    });
  });

  describe('registry validation', () => {
    it.each([
      ['a duplicate name', [Second, Irreversible], 'registered twice'],
      ['an unsorted list', [Third, First], 'must be listed before'],
      ['a bad name', [BadName], 'does not match'],
      ['an undecorated class', [Undecorated], 'not decorated'],
    ])('throws on %s', (_label, inputRegistry, expectedMessage) => {
      const actual = () => createRunner(inputRegistry);

      expect(actual).toThrow(ErrorCode.MIGRATION_REGISTRY_INVALID);
      expect(actual).toThrow(expectedMessage);
    });

    it('accepts the real registry', () => {
      expect(() => createRunner(undefined)).not.toThrow();
    });
  });
});
