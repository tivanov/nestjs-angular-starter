import 'reflect-metadata';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CreateUserSettingsCommand } from './create-user-settings.command.js';
import { UserRoleEnum } from '../enums/index.js';

export class CreateUserCommand {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  avatar?: string;

  @MaxLength(200)
  @IsString()
  @IsOptional()
  firstName?: string;

  @MaxLength(200)
  @IsString()
  @IsOptional()
  lastName?: string;

  @MaxLength(100)
  @MinLength(5)
  @IsString()
  userName: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  @MinLength(6)
  password: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  phone?: string;

  @MaxLength(1000)
  @IsString()
  @IsOptional()
  address?: string;

  @IsNotEmpty()
  @IsEnum(UserRoleEnum)
  role: UserRoleEnum;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CreateUserSettingsCommand)
  settings?: CreateUserSettingsCommand;
}
