import { randomUUID } from 'node:crypto';
import { AppUnauthorizedException } from './../../shared/exceptions/app-unauthorized-exception.js';
import { TokenPayload } from '../model/token-payload.js';
import { ConfigService } from '@nestjs/config';
import { RefreshToken } from '../model/refresh-token.model.js';
import { User } from '../../users/model/user.model.js';
import { Injectable, Logger } from '@nestjs/common';
import { UsersService } from '../../users/services/users.service.js';
import { CryptographyHelpersService } from '../../utils/services/cryptography-helpers.service.js';
import { JwtService, TokenExpiredError } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Request } from 'express';
import DeviceDetector from 'device-detector-js';
import { getClientIp } from 'request-ip';
import { IAuthConfig } from '../../../config/model.js';
import {
  CreateRefreshTokenCommand,
  ErrorCode,
  IdentityProviderEnum,
  LoginResponseDto,
  RefreshResponseDto,
  UserDto,
} from '@app/contracts';
import { IdentitiesService } from './identities.service.js';
import { Identity } from '../model/identity.model.js';
import { UserMappers } from '../../users/mappers/user.mappers.js';

@Injectable()
export class AuthService {
  private logger = new Logger(AuthService.name);

  private readonly deviceDetector = new DeviceDetector();

  private authConfig: IAuthConfig;

  constructor(
    @InjectModel(RefreshToken.name)
    private readonly refreshTokenModel: Model<RefreshToken>,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly identities: IdentitiesService,
    private readonly cryptography: CryptographyHelpersService,
    config: ConfigService,
  ) {
    this.authConfig = config.get<IAuthConfig>('auth');
  }

  public async getRefreshTokenSuccessResponse(
    user: User,
    identity: Identity,
    refreshToken: RefreshToken,
  ): Promise<RefreshResponseDto> {
    const token = await this.createAccessToken(user, identity);
    const expiration = Math.floor(refreshToken.expiresAt.getTime() / 1000);
    const issuedAt = Math.floor(Date.now() / 1000);
    if (expiration <= issuedAt) {
      throw new AppUnauthorizedException(ErrorCode.REFRESH_TOKEN_EXPIRED);
    }

    const replacement = await this.jwtService.signAsync(
      {
        ...(await this.getTokenPayload(user, identity)),
        jti: randomUUID(),
        iat: issuedAt,
      },
      {
        secret: this.authConfig.jwtRefreshSecret,
        expiresIn: expiration - issuedAt,
      },
    );
    const expiresAt = refreshToken.expiresAt;
    const now = new Date();
    if (expiresAt <= now) {
      throw new AppUnauthorizedException(ErrorCode.REFRESH_TOKEN_EXPIRED);
    }

    const rotation = await this.refreshTokenModel.updateOne(
      {
        _id: refreshToken._id,
        tokenHash: refreshToken.tokenHash,
        isRevoked: false,
        browser: refreshToken.browser,
        expiresAt: { $gt: now },
      },
      { $set: { tokenHash: this.cryptography.sha256(replacement) } },
    );
    if (rotation.modifiedCount !== 1) {
      throw new AppUnauthorizedException(ErrorCode.REFRESH_TOKEN_INVALID);
    }

    return {
      token,
      refreshToken: replacement,
      expirationDate: expiresAt.toISOString(),
    };
  }

  public async getLoginSuccessResponse(
    req: Request,
    provider: IdentityProviderEnum,
  ): Promise<LoginResponseDto> {
    const user = req.user as User;
    const identity = await this.identities.getValid(
      user._id.toHexString(),
      provider,
    );

    // should never happen
    if (!identity) {
      throw new AppUnauthorizedException(ErrorCode.IDENTITY_NOT_FOUND);
    }

    const refreshToken = await this.createRefreshToken(req, user, identity);

    return {
      token: await this.createAccessToken(user, identity),
      refreshToken: refreshToken.token,
      expirationDate: refreshToken.expiresAt.toISOString(),
      user: UserMappers.toDto(user) as UserDto,
    };
  }

  public async validateRefreshToken(
    req: Request,
    token: string,
  ): Promise<{ refreshToken: RefreshToken; user: User; identity: Identity }> {
    if (!token) {
      throw new AppUnauthorizedException(ErrorCode.REFRESH_TOKEN_MISSING);
    }

    let payload: TokenPayload;
    try {
      payload = await this.jwtService.verifyAsync(token, {
        secret: this.authConfig.jwtRefreshSecret,
      });
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        throw new AppUnauthorizedException(ErrorCode.REFRESH_TOKEN_EXPIRED);
      } else {
        this.logger.error(error);
        throw new AppUnauthorizedException(ErrorCode.REFRESH_TOKEN_INVALID);
      }
    }

    const tokenDoc = await this.refreshTokenModel
      .findOne({
        tokenHash: this.cryptography.sha256(token),
        isRevoked: false,
        browser: this.getBrowserInfo(req),
        user: payload.sub,
        expiresAt: {
          $gt: new Date(),
        },
      })
      .lean();

    if (!tokenDoc) {
      throw new AppUnauthorizedException(ErrorCode.REFRESH_TOKEN_INVALID);
    }

    const identity = await this.identities.getValid(
      payload.sub,
      payload.provider,
      payload.version,
    );

    if (!identity?._id.equals(tokenDoc.identity)) {
      throw new AppUnauthorizedException(ErrorCode.REFRESH_TOKEN_INVALID);
    }

    const user = await this.usersService.expectEntityExists(
      payload.sub as string,
      ErrorCode.USER_NOT_FOUND,
    );

    this.usersService.verifyIsAllowedToUseSession(user);

    return { refreshToken: tokenDoc, user, identity };
  }

  private async createAccessToken(
    user: User,
    identity: Identity,
  ): Promise<string> {
    // secret and exp time are set when JWT module is loaded in auth module
    return await this.jwtService.signAsync(
      await this.getTokenPayload(user, identity),
    );
  }

  private async createRefreshToken(
    req: Request,
    user: User,
    identity: Identity,
  ): Promise<{ token: string; expiresAt: Date }> {
    const tokenPayload = await this.getTokenPayload(user, identity);
    const token = await this.jwtService.signAsync(
      { ...tokenPayload, jti: randomUUID() },
      {
        secret: this.authConfig.jwtRefreshSecret,
        expiresIn: this.authConfig.jwtRefreshExpirationTime,
      },
    );
    const { exp } = this.jwtService.decode<{ exp: number }>(token);
    const expiresAt = new Date(exp * 1000);

    const command: CreateRefreshTokenCommand = {
      tokenHash: this.cryptography.sha256(token),
      ip: this.getIp(req),
      browser: this.getBrowserInfo(req),
      country: this.getCountry(req),
      expiresAt,
      user: (req.user as User)._id.toHexString(),
      identity: identity._id.toHexString(),
    };

    await this.refreshTokenModel.create(command);
    return { token, expiresAt };
  }

  private async getTokenPayload(
    user: User,
    identity: Identity,
  ): Promise<TokenPayload> {
    return {
      username: user.userName,
      sub: user._id.toHexString(),
      role: user.role,
      provider: identity.provider,
      version: identity.version,
    };
  }

  private getIp(req: Request): string {
    return getClientIp(req);
  }

  private getBrowserInfo(req: Request): string {
    const userAgent = req.get('user-agent');
    if (!userAgent) {
      return 'missing-user-agent';
    }

    const { client, os } = this.deviceDetector.parse(userAgent);
    if (!client?.name) {
      return `unknown-user-agent:${this.cryptography.sha256(userAgent)}`;
    }

    return `${client.name} / ${os?.name || 'Unknown OS'}`;
  }

  private getCountry(req: Request): string {
    return req.get('cf-ipcountry') || 'XX';
  }
}
