import { IsOptional, IsString } from 'class-validator';

/** Not a `ShapeableQuery`: a plan is not a paged list. */
export class GetMigrationPlanQuery {
  /** Migration name, `'0'` to revert everything, or omitted for latest. */
  @IsOptional()
  @IsString()
  target?: string;
}
