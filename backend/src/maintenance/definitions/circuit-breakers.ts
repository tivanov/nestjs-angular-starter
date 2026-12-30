import { CircuitBreakerOperationEnum } from '@app/contracts';

/**
 * Demo breakers, so the admin pages have something to show and the Cypress
 * full-stack suite has records to act on. No code path creates a breaker
 * without a failing external call. Each open breaker is used by one test
 * because resetting or changing it consumes it.
 */
export interface CircuitBreakerSeed {
  resourceId: string;
  open: boolean;
}

export const CircuitBreakersDefinition: CircuitBreakerSeed[] = [
  { resourceId: 'demo-closed', open: false },
  { resourceId: 'demo-open-reset', open: true },
  { resourceId: 'demo-open-schedule', open: true },
  { resourceId: 'demo-closed-open', open: false },
];

export const CircuitBreakerSeedOperation =
  CircuitBreakerOperationEnum.ExternalApi;
