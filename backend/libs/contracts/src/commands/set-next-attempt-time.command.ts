import { IsDateString } from 'class-validator';

export class SetNextAttemptTimeCommand {
  @IsDateString()
  nextAttemptTime: string;
}
