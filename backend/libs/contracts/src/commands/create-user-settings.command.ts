import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateUserSettingsCommand {
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currencyCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  language?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  theme?: string;
}
