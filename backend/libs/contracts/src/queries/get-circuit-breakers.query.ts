import { IsOptional, IsEnum } from 'class-validator';
import { CircuitBreakerOperationEnum } from '../enums/index.js';
import { ShapeableQuery } from './shapeable-query.js';

export class GetCircuitBreakersQuery extends ShapeableQuery {
  @IsOptional()
  @IsEnum(CircuitBreakerOperationEnum)
  operation?: CircuitBreakerOperationEnum;

  @IsOptional()
  resourceId?: string;
}
