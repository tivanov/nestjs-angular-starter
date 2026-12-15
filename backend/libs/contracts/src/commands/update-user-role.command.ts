import { IsEnum } from 'class-validator';
import { UserRoleEnum } from '../enums/index.js';

export class UpdateUserRoleCommand {
  @IsEnum(UserRoleEnum)
  role: UserRoleEnum;
}
