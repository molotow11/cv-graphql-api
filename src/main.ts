import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Env } from './config/env.validation';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  // Lets PrismaService close its pool on SIGTERM (docker stop, platform redeploys).
  app.enableShutdownHooks();

  const port = app.get(ConfigService<Env, true>).get('PORT', { infer: true });
  await app.listen(port, '0.0.0.0');
  Logger.log(`Apollo Sandbox: http://localhost:${port}/graphql`, 'Bootstrap');
}

void bootstrap();
