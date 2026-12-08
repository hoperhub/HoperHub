import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger, Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import { AuthService } from './auth.service';
import { AuthController, HealthController, PermissionGuard, SessionGuard, WorkspaceController } from './controllers';
import { config } from './config';
import { Database } from './database';
import { PublicIntakeController } from './public-intake';
import { AdmissionsController } from './admissions';
import { PeopleController, PeopleService } from './people';
import { AcademicController, AcademicService } from './academic';
import { FinanceController, FinanceService } from './finance';
import { ReportingController } from './reporting';
import { TasksController } from './tasks';

@Module({
  controllers: [AuthController, HealthController, WorkspaceController, PublicIntakeController, AdmissionsController, PeopleController, AcademicController, FinanceController, ReportingController, TasksController],
  providers: [Database, AuthService, SessionGuard, PermissionGuard, PeopleService, AcademicService, FinanceService],
})
class AppModule {}

@Catch()
class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const details = error instanceof HttpException ? error.getResponse() : undefined;
    const body = typeof details === 'object' && details !== null ? details as Record<string, unknown> : {};
    const requestId = res.getHeader('x-request-id');
    const code = status >= 500 ? 'SERVICE_UNAVAILABLE' : (typeof body.code === 'string' ? body.code : 'HTTP_' + status);
    const message = status >= 500 ? 'Dịch vụ tạm thời chưa sẵn sàng.'
      : typeof body.message === 'string' ? body.message : 'Dữ liệu không hợp lệ.';
    if (status >= 500) this.logger.error({ requestId, status, code });
    res.status(status).json({ code, message, requestId, ...(body.fields ? { fields: body.fields } : {}) });
  }
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1', { exclude: ['api/v2/{*path}'] });
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('x-request-id', randomUUID());
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.useGlobalFilters(new HttpErrorFilter());
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    validationError: { target: false, value: false },
  }));
  if (process.env.NODE_ENV !== 'production') {
    const swagger = new DocumentBuilder().setTitle('Hoper Hub').setVersion('1').addCookieAuth('hoper_session').build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swagger));
  }
  await app.listen(config.port, '127.0.0.1');
}

void bootstrap().catch(() => {
  Logger.error('The Hoper API could not start.');
  process.exitCode = 1;
});
