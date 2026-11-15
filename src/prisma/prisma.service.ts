import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, PrismaClient } from '@prisma/client';
import { Env } from '../config/env.validation';

@Injectable()
export class PrismaService
  extends PrismaClient<Prisma.PrismaClientOptions, 'query'>
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService<Env, true>) {
    const logQueries = config.get('PRISMA_LOG_QUERIES', { infer: true });
    super({
      datasourceUrl: config.get('DATABASE_URL', { infer: true }),
      log: logQueries ? [{ emit: 'event', level: 'query' }] : [],
    });
    if (logQueries) {
      this.$on('query', (event) => this.logger.debug(`${event.query} ${event.params}`));
    }
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
