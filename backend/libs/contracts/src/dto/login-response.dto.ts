import { RefreshResponseDto } from './refresh-response.dto.js';
import { UserDto } from './user.dto.js';

export interface LoginResponseDto extends RefreshResponseDto {
  user: UserDto;
}
