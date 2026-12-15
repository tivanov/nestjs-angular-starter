import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateSystemConfigCommand {
  @IsBoolean()
  @IsOptional()
  maintenanceMode?: boolean;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  announcement?: string;
}
