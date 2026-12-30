// backend/src/system/services/circuit-breaker.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PaginateModel, QueryFilter, PaginateResult } from 'mongoose';
import { CircuitBreaker } from '../model/circuit-breaker.model.js';
import { BaseService } from 'src/shared/base/base-service.js';
import {
  CircuitBreakerOperationEnum,
  GetCircuitBreakersQuery,
  CircuitBreakerStateEnum,
} from '@app/contracts';

@Injectable()
export class CircuitBreakersService extends BaseService<CircuitBreaker> {
  private readonly logger = new Logger(CircuitBreakersService.name);

  constructor(
    @InjectModel(CircuitBreaker.name)
    circuitBreakerModel: Model<CircuitBreaker>,
  ) {
    super(circuitBreakerModel);
  }

  async get(
    query: GetCircuitBreakersQuery,
  ): Promise<PaginateResult<CircuitBreaker>> {
    const filter: QueryFilter<CircuitBreaker> = {};

    if (query.operation) {
      filter.operation = query.operation;
    }

    if (query.resourceId) {
      filter.resourceId = query.resourceId;
    }

    const options = this.getPaginationOptions(query);
    if (!query.sortBy) {
      // Problems first. Descending by value gives open, half-open, closed.
      options.sort = { state: -1, lastFailureTime: -1, _id: -1 };
    }

    return await (this.objectModel as PaginateModel<CircuitBreaker>).paginate(
      filter,
      options,
    );
  }

  async executeWithCircuitBreaker<T>(
    operation: CircuitBreakerOperationEnum,
    resourceId: string,
    operationFn: () => Promise<T>,
    options?: {
      failureThreshold?: number;
      resetTimeoutMs?: number;
      successThreshold?: number;
      onOpen?: () => void;
    },
  ): Promise<T | null> {
    let circuitBreaker = await this.getOrCreate(operation, resourceId, options);

    if (circuitBreaker.state === CircuitBreakerStateEnum.Open) {
      if (this.shouldAttemptReset(circuitBreaker)) {
        circuitBreaker = await this.baseUpdate(circuitBreaker._id.toString(), {
          state: CircuitBreakerStateEnum.HalfOpen,
          failureCount: 0,
          successCount: 0,
        });
      } else {
        this.logger.warn(
          `Circuit breaker is OPEN for ${operation}:${resourceId}. Next attempt at ${circuitBreaker.nextAttemptTime}`,
        );
        return null;
      }
    }

    try {
      const result = await operationFn();
      await this.recordSuccess(circuitBreaker);
      return result;
    } catch (error) {
      const updatedCb = await this.recordFailure(circuitBreaker, error);
      if (updatedCb.state === CircuitBreakerStateEnum.Open) {
        if (options.onOpen) {
          await options.onOpen();
        }
      }

      throw error;
    }
  }

  async reset(
    operation: CircuitBreakerOperationEnum,
    resourceId: string,
  ): Promise<void> {
    await this.objectModel.updateOne(
      { operation, resourceId },
      {
        state: CircuitBreakerStateEnum.Closed,
        failureCount: 0,
        successCount: 0,
        lastFailureTime: undefined,
        nextAttemptTime: undefined,
        lastError: undefined,
      },
    );
  }

  /** Forces the breaker open for its configured reset timeout. */
  async open(id: string): Promise<CircuitBreaker> {
    const circuitBreaker = await this.expectEntityExists(id);
    return await this.baseUpdate(id, {
      state: CircuitBreakerStateEnum.Open,
      lastFailureTime: new Date(),
      nextAttemptTime: new Date(Date.now() + circuitBreaker.resetTimeoutMs),
    });
  }

  async setNextAttemptTime(
    id: string,
    nextAttemptTime: Date,
  ): Promise<CircuitBreaker> {
    await this.expectEntityExists(id);
    return await this.baseUpdate(id, { nextAttemptTime });
  }

  private async getOrCreate(
    operation: CircuitBreakerOperationEnum,
    resourceId: string,
    options?: {
      failureThreshold?: number;
      resetTimeoutMs?: number;
      successThreshold?: number;
    },
  ): Promise<CircuitBreaker> {
    const circuitBreaker = await this.objectModel
      .findOne({
        operation,
        resourceId,
      })
      .lean();

    if (circuitBreaker) {
      return circuitBreaker;
    }

    return await this.baseCreate({
      operation,
      resourceId,
      failureThreshold: options?.failureThreshold || 1,
      resetTimeoutMs: options?.resetTimeoutMs || 1000 * 60 * 15,
      successThreshold: options?.successThreshold || 2,
    });
  }

  private shouldAttemptReset(circuitBreaker: CircuitBreaker): boolean {
    if (!circuitBreaker.nextAttemptTime) {
      return true;
    }

    return new Date() >= circuitBreaker.nextAttemptTime;
  }

  private async recordSuccess(circuitBreaker: CircuitBreaker): Promise<void> {
    const patch: Partial<CircuitBreaker> = {
      successCount: circuitBreaker.successCount + 1,
      lastFailureTime: undefined,
      nextAttemptTime: undefined,
    };

    if (circuitBreaker.state === CircuitBreakerStateEnum.HalfOpen) {
      if (patch.successCount >= circuitBreaker.successThreshold) {
        patch.state = CircuitBreakerStateEnum.Closed;
        patch.failureCount = 0;
        patch.successCount = 0;
      }
    }

    await this.baseUpdate(circuitBreaker._id.toString(), patch);
  }

  private async recordFailure(
    circuitBreaker: CircuitBreaker,
    error: any,
  ): Promise<CircuitBreaker> {
    const patch: Partial<CircuitBreaker> = {
      failureCount: circuitBreaker.failureCount + 1,
      lastFailureTime: new Date(),
      lastError: error.message || 'Unknown error',
      successCount: 0,
    };

    if (patch.failureCount >= circuitBreaker.failureThreshold) {
      patch.state = CircuitBreakerStateEnum.Open;
      patch.nextAttemptTime = new Date(
        Date.now() + circuitBreaker.resetTimeoutMs,
      );
      this.logger.warn(
        `Circuit breaker OPENED for ${circuitBreaker.operation}:${circuitBreaker.resourceId} ` +
          `after ${patch.failureCount} failures`,
      );
    }

    return await this.baseUpdate(circuitBreaker._id.toString(), patch);
  }
}
