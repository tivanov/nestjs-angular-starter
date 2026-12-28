import { ErrorCode, LoginCommand } from '@app/contracts';
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { validate as validateCommand } from 'class-validator';
import type { Request } from 'express';
import { Strategy } from 'passport-local';
import { AppBadRequestException } from '../../shared/exceptions/app-bad-request-exception.js';
import { AppUnauthorizedException } from '../../shared/exceptions/app-unauthorized-exception.js';
import { User } from '../../users/model/user.model.js';
import { UsersService } from '../../users/services/users.service.js';

@Injectable()
export class LocalUsernamePasswordStrategy extends PassportStrategy(
  Strategy,
  'local-username-password-strategy',
) {
  constructor(private readonly userService: UsersService) {
    super({
      passReqToCallback: true,
      usernameField: 'userName',
      passwordField: 'password',
    });
  }

  override authenticate(request: Request): void {
    const { userName, password } = request.body ?? {};
    // Passport Local can discard malformed values before reaching validate().
    if (
      [userName, password].some(
        (value) => value != null && typeof value !== 'string',
      )
    ) {
      return this.error(
        new AppBadRequestException(ErrorCode.INVALID_USERNAME_PASSWORD),
      );
    }

    super.authenticate(request);
  }

  async validate(request: Request): Promise<User> {
    const { userName, password } = request.body ?? {};
    const command = Object.assign(new LoginCommand(), { userName, password });
    const errors = await validateCommand(command);
    if (errors.some((error) => error.constraints?.isNotEmpty)) {
      throw new AppUnauthorizedException(ErrorCode.INVALID_USERNAME_PASSWORD);
    }

    if (errors.length > 0) {
      throw new AppBadRequestException(ErrorCode.INVALID_USERNAME_PASSWORD);
    }

    return this.userService.login(command.userName, command.password, request);
  }
}
