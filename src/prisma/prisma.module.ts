import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/** Global: one connection pool for the whole app; only repositories should inject it. */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
