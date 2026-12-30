import {
  CircuitBreakerOperationEnum,
  CircuitBreakerStateEnum,
} from '../enums/index.js';
import { BaseEntityDto } from './base-entity.dto.js';

export interface CircuitBreakerDto extends BaseEntityDto {
  operation: CircuitBreakerOperationEnum;
  resourceId: string;
  state: CircuitBreakerStateEnum;
  failureCount: number;
  failureThreshold: number;
  lastFailureTime: string;
  nextAttemptTime: string;
  resetTimeoutMs: number;
  successCount: number;
  successThreshold: number;
  lastError: string;
}
