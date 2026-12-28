import type { NestExpressApplication } from '@nestjs/platform-express';
import type { RequestHandler, Response } from 'express';
import config from '../../config/test.js';
import { setupHttp } from './setup-http.js';

describe('setupHttp', () => {
  it('sets security headers before parsing request bodies', async () => {
    const headers = new Map([['X-Powered-By', 'Express']]);
    const response = {
      setHeader: (key: string, value: string) => headers.set(key, value),
      removeHeader: (key: string) => headers.delete(key),
    } as unknown as Response;
    const middleware: RequestHandler[] = [];
    let parserIndex = 0;
    const app = {
      set: vi.fn(),
      use: (handler: RequestHandler) => middleware.push(handler),
      useBodyParser: () => (parserIndex = middleware.length),
      enableCors: vi.fn(),
      useGlobalPipes: vi.fn(),
      enableVersioning: vi.fn(),
    } as unknown as NestExpressApplication;

    setupHttp(app, config.app);
    for (const handler of middleware.slice(0, parserIndex)) {
      await new Promise<void>((resolve, reject) =>
        handler({} as Parameters<RequestHandler>[0], response, (error) =>
          error ? reject(error) : resolve(),
        ),
      );
    }

    expect(headers.has('X-Powered-By')).toBe(false);
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    expect(headers.get('Content-Security-Policy')).toContain(
      "default-src 'self'",
    );
  });
});
