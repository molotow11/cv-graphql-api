import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { GraphQLResolveInfo } from 'graphql';
import { Env } from '../config/env.validation';
import { ApiKeyGuard } from './api-key.guard';
import { Public } from './public.decorator';

const KEY = 'secret-key';

/** Reflector reads metadata off these targets; Nest always supplies real ones at runtime. */
const handler = (): void => {};
const controllerTarget = { kind: 'handler-target' };

const guardWith = (accessKey: string): ApiKeyGuard =>
  new ApiKeyGuard({ get: () => accessKey } as unknown as ConfigService<Env, true>, new Reflector());

const requestWith = (headers: Record<string, string>): Request =>
  ({ get: (name: string) => headers[name] }) as unknown as Request;

function httpContext(headers: Record<string, string>): ExecutionContext {
  const req = requestWith(headers);
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => controllerTarget,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function graphqlContext(headers: Record<string, string>, fields: string[]): ExecutionContext {
  const info = {
    operation: {
      operation: fields.includes('updateProfileNotes') ? 'mutation' : 'query',
      selectionSet: {
        selections: fields.map((value) => ({ kind: 'Field', name: { value } })),
      },
    },
  } as unknown as GraphQLResolveInfo;
  // The [root, args, context, info] layout GqlExecutionContext expects.
  const args = [{}, {}, { req: requestWith(headers) }, info];

  return {
    getType: () => 'graphql',
    getHandler: () => handler,
    getClass: () => controllerTarget,
    getArgs: () => args,
    getArgByIndex: (index: number) => args[index],
  } as unknown as ExecutionContext;
}

class PublicController {
  @Public()
  handler(): void {}
}

describe('ApiKeyGuard', () => {
  describe('REST routes', () => {
    it('accepts the configured key', () => {
      expect(guardWith(KEY).canActivate(httpContext({ 'x-api-key': KEY }))).toBe(true);
    });

    it('rejects a missing or wrong key', () => {
      expect(() => guardWith(KEY).canActivate(httpContext({}))).toThrow(UnauthorizedException);
      expect(() => guardWith(KEY).canActivate(httpContext({ 'x-api-key': 'nope' }))).toThrow(
        UnauthorizedException,
      );
    });

    it('allows handlers marked @Public()', () => {
      const context = {
        getType: () => 'http',
        getHandler: () => PublicController.prototype.handler,
        getClass: () => PublicController,
        switchToHttp: () => ({ getRequest: () => requestWith({}) }),
      } as unknown as ExecutionContext;

      expect(guardWith(KEY).canActivate(context)).toBe(true);
    });
  });

  describe('GraphQL operations', () => {
    it('allows introspection without a key so the Sandbox explorer works', () => {
      expect(guardWith(KEY).canActivate(graphqlContext({}, ['__schema']))).toBe(true);
      expect(guardWith(KEY).canActivate(graphqlContext({}, ['__type']))).toBe(true);
    });

    it('rejects a data query and a mutation without a key', () => {
      expect(() => guardWith(KEY).canActivate(graphqlContext({}, ['profile']))).toThrow(
        UnauthorizedException,
      );
      expect(() =>
        guardWith(KEY).canActivate(graphqlContext({}, ['updateProfileNotes'])),
      ).toThrow(UnauthorizedException);
    });

    it('does not treat introspection mixed with real fields as anonymous', () => {
      expect(() => guardWith(KEY).canActivate(graphqlContext({}, ['__schema', 'profile']))).toThrow(
        UnauthorizedException,
      );
    });

    it('accepts a data operation with the key', () => {
      expect(guardWith(KEY).canActivate(graphqlContext({ 'x-api-key': KEY }, ['profile']))).toBe(
        true,
      );
    });

    it('fails closed when ACCESS_KEY is not configured', () => {
      expect(() => guardWith('').canActivate(graphqlContext({ 'x-api-key': '' }, ['profile']))).toThrow(
        /ACCESS_KEY is not configured/,
      );
    });
  });
});
