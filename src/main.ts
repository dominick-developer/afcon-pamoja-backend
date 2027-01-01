import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import type { Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const config = app.get(ConfigService);

  app.use(helmet());

  const configuredOrigins = (config.get<string>('cors.origins') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const isProduction = config.get<string>('app.env') === 'production';

  app.enableCors({
    origin: (origin, callback) => {
      // Requests without Origin are non-browser clients (health checks, server-to-server).
      if (!origin) return callback(null, true);
      let parsed: URL;
      try {
        parsed = new URL(origin);
      } catch {
        return callback(new Error('Invalid request origin'));
      }
      const trustedHostedOrigin =
        parsed.protocol === 'https:' &&
        (parsed.hostname.endsWith('.web.app') ||
          parsed.hostname.endsWith('.firebaseapp.com'));
      const localDevelopmentOrigin =
        !isProduction &&
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
      if (
        configuredOrigins.includes(origin) ||
        trustedHostedOrigin ||
        localDevelopmentOrigin
      ) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Webhook-Signature'],
  });

  app.setGlobalPrefix(config.get<string>('app.prefix') ?? 'api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  const port = process.env.PORT || 3100;
  await app.listen(port, '0.0.0.0');
  console.log(`MAVO AFRICA API listening on port ${port}`);
}

bootstrap().catch((err) => {
  console.error('Fatal bootstrap error:', err);
  process.exit(1);
});