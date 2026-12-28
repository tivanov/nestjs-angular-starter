export class CreateRefreshTokenCommand {
  tokenHash: string;

  isRevoked?: boolean;

  expiresAt: Date;

  ip: string;

  browser: string;

  country: string;

  user: string;

  identity: string;
}
