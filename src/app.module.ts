import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import type { Request } from 'express';
import { join } from 'node:path';
import { ApiKeyGuard } from './common/api-key.guard';
import { Env, validateEnv } from './config/env.validation';
import type { GraphQLContext } from './graphql/graphql-context';
import { LoadersFactory } from './graphql/loaders.factory';
import { LoadersModule } from './graphql/loaders.module';
import { HealthController } from './health/health.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    PrismaModule,
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      imports: [LoadersModule],
      inject: [ConfigService, LoadersFactory],
      useFactory: (config: ConfigService<Env, true>, loaders: LoadersFactory) => ({
        // Code-first: TypeScript classes are the schema. Outside production the generated SDL
        // is written to schema.gql so schema changes show up in code review.
        autoSchemaFile:
          config.get('NODE_ENV', { infer: true }) === 'production'
            ? true
            : join(process.cwd(), 'schema.gql'),
        sortSchema: true,
        // The deliverable is a public, explorable API: keep introspection and serve Apollo
        // Sandbox at /graphql in every environment, production included.
        introspection: true,
        playground: false,
        plugins: [ApolloServerPluginLandingPageLocalDefault({ embed: true, includeCookies: false })],
        context: ({ req }: { req: Request }): GraphQLContext => ({
          req,
          loaders: loaders.create(),
        }),
      }),
    }), 
  ],
  controllers: [HealthController],
  providers: [
    // Global gate over every resolver field and future REST route. Introspection and @Public()
    // handlers (the /health probe) stay anonymous so the card remains browsable.
    { provide: APP_GUARD, useClass: ApiKeyGuard },
  ],
})
export class AppModule {}
