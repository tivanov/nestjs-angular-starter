import { IsOptional, IsString } from 'class-validator';

export class MigrateCommand {
  /** Migration name, `'0'` to revert everything, or omitted/null for latest. */
  @IsOptional()
  @IsString()
  target?: string | null;
}
