import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import type { Request } from 'express';
import { Kind, type GraphQLResolveInfo } from 'graphql';
import { timingSafeEqual } from 'node:crypto';
import { Env } from '../config/env.validation';
import type { GraphQLContext } from '../graphql/graphql-context';
import { IS_PUBLIC_KEY } from './public.decorator';

/**
 * Gate for every GraphQL operation — queries and mutations alike — plus any future REST route.
 * Registered globally as `APP_GUARD`, so new resolvers are covered without extra wiring.
 *
 * Three carve-outs keep the API browsable without a secret:
 *  - `@Public()` handlers such as `/health`, polled anonymously by Docker and hosting platforms;
 *  - the Sandbox landing page, which Apollo serves before any resolver runs;
 *  - introspection (`__schema` / `__type`), without which the Sandbox explorer renders no schema.
 *
 * Everything that touches real data needs the `x-api-key` header.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const isGraphQL = context.getType<'http' | 'graphql'>() === 'graphql';
    if (isGraphQL && this.isIntrospectionOnly(context)) return true;

    const expected = this.config.get('ACCESS_KEY', { infer: true });
    if (!expected) {
      // Fail closed: an unconfigured key must not turn the API into an open one.
      throw new UnauthorizedException('Request rejected: ACCESS_KEY is not configured');
    }

    const given = Buffer.from(this.requestOf(context).get('x-api-key') ?? '');
    const wanted = Buffer.from(expected);
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      throw new UnauthorizedException('Invalid or missing API key');
    }
    return true;
  }

  /**
   * True when the operation selects nothing but `__schema` / `__type` — i.e. the shape a GraphQL
   * client sends to render its schema explorer. A request mixing introspection with real fields
   * is not introspection and must authenticate.
   */
  private isIntrospectionOnly(context: ExecutionContext): boolean {
    const { operation } = GqlExecutionContext.create(context).getInfo<GraphQLResolveInfo>();
    return operation.selectionSet.selections.every(
      (selection) => selection.kind === Kind.FIELD && selection.name.value.startsWith('__'),
    );
  }

  /**
   * GraphQL and REST execution contexts carry the request in different argument slots:
   * `GqlExecutionContext` would hand back the Express response for an HTTP route.
   */
  private requestOf(context: ExecutionContext): Request {
    return context.getType<'http' | 'graphql'>() === 'graphql'
      ? GqlExecutionContext.create(context).getContext<GraphQLContext>().req
      : context.switchToHttp().getRequest<Request>();
  }
}
