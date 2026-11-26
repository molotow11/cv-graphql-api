import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GqlExecutionContext } from '@nestjs/graphql';
import { timingSafeEqual } from 'node:crypto';
import { Env } from '../config/env.validation';
import type { GraphQLContext } from '../graphql/graphql-context';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Env, true>) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get('ACCESS_KEY', { infer: true });
    if (!expected) {
      throw new UnauthorizedException('Writes are disabled; set ACCESS_KEY to enable them');
    }
    const provided = GqlExecutionContext.create(context).getContext<GraphQLContext>().req.get(
      'x-api-key',
    );
    const given = Buffer.from(provided ?? '');
    const wanted = Buffer.from(expected);
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      throw new UnauthorizedException('Invalid API key');
    }
    return true;
  }
}