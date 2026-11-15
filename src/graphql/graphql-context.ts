import type { Request } from 'express';
import type { RequestLoaders } from './loaders.factory';

export interface GraphQLContext {
  req: Request;
  loaders: RequestLoaders;
}
