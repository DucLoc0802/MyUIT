import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import {
  UnprocessableEntityException,
  ValidationPipe,
  PipeTransform,
} from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { Request, Response, NextFunction, json } from 'express';
import { AppModule } from './app.module';
import { ApiErrorFilter } from './common/http';
import { enrichOpenApi } from './openapi';
import { runtimeConfig } from './config';
class RejectNullPipe implements PipeTransform {
  transform(value: unknown) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [key, field] of Object.entries(value))
        if (
          field === null &&
          !['rating', 'grade', 'recurrenceEnd'].includes(key)
        )
          throw new UnprocessableEntityException(`${key} không được để null.`);
    }
    return value;
  }
}
export async function createApp() {
  const { webOrigin: origin } = runtimeConfig();
  const app = await NestFactory.create(AppModule, {
    logger: process.env.NODE_ENV === 'test' ? false : ['error', 'warn', 'log'],
  });
  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1');
  // Only this bounded source-cell endpoint needs more than Nest's default JSON limit.
  app.use('/api/v1/timetable-imports/normalized', json({ limit: '10mb' }));
  // Nest detects jsonParser by name, including scoped middleware. Register its
  // usual 100 KB parser explicitly so other endpoints keep receiving JSON.
  app.use(json({ limit: '100kb' }));
  app.use(helmet());
  app.use(
    '/api/v1/users/me/personal-data',
    rateLimit({
      windowMs: 15 * 60000,
      limit: 5,
      skipSuccessfulRequests: true,
      handler: (_req: Request, res: Response) =>
        res.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: 'Bạn đã thử xác nhận quá nhiều lần. Vui lòng thử lại sau.',
          },
        }),
    }),
  );
  app.use(cookieParser());
  app.enableCors({
    origin,
    credentials: true,
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      (req.header('sec-fetch-site') === 'cross-site' ||
        (req.header('origin') && req.header('origin') !== origin))
    ) {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'Nguồn yêu cầu không được cho phép.',
        },
        requestId: crypto.randomUUID(),
      });
      return;
    }
    next();
  });
  app.use(
    ['/api/v1/auth/login', '/api/v1/auth/register'],
    rateLimit({
      windowMs: 15 * 60000,
      limit: 60,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req: Request, res: Response) =>
        res.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.',
          },
          requestId: crypto.randomUUID(),
        }),
      message: {
        error: {
          code: 'RATE_LIMITED',
          message: 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.',
        },
      },
    }),
  );
  app.use(
    ['/api/v1/auth/login', '/api/v1/auth/register'],
    rateLimit({
      windowMs: 15 * 60000,
      limit: 10,
      skipSuccessfulRequests: true,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req: Request, res: Response) =>
        res.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: 'Vui lòng đợi trước khi thử đăng nhập lại.',
          },
          requestId: crypto.randomUUID(),
        }),
      message: {
        error: {
          code: 'RATE_LIMITED',
          message: 'Vui lòng đợi trước khi thử đăng nhập lại.',
        },
      },
    }),
  );
  app.useGlobalPipes(
    new RejectNullPipe(),
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      exceptionFactory: (errors) =>
        new UnprocessableEntityException(
          errors.flatMap((e) => Object.values(e.constraints ?? {})),
        ),
    }),
  );
  app.useGlobalFilters(new ApiErrorFilter());
  const document = enrichOpenApi(
    SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('MyUIT REST API')
        .setVersion('1.0.0')
        .setDescription(
          'Implemented NestJS reference API. Academic results remain unavailable without verified sources.',
        )
        .addCookieAuth('myuit_session')
        .build(),
    ),
  );
  SwaggerModule.setup('api/docs', app, document, {
    jsonDocumentUrl: 'api/openapi.json',
  });
  return { app, document };
}
