import helmet from 'helmet';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { IAppConfig } from '../../config/model.js';
import { setupCors } from './setup-cors.js';
import { setupLogging } from './setup-logging.js';

export function setupHttp(app: NestExpressApplication, appConfig: IAppConfig) {
  // Behind a proxy, take the client IP from X-Forwarded-For (used by rate limiting)
  if (appConfig.trustProxyHops) {
    app.set('trust proxy', appConfig.trustProxyHops);
  }

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));

  // raise the limit of the request body
  app.useBodyParser('json', { limit: '10mb' });

  setupCors(app, appConfig);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  setupLogging(app);

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
}
