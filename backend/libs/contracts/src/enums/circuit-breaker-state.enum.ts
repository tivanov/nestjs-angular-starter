export enum CircuitBreakerStateEnum {
  Closed = 'closed', // Normal operation
  Open = 'open', // Circuit is open, failing fast
  HalfOpen = 'half-open', // Testing if service is back
}
