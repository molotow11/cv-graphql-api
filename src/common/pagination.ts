import { BadRequestException } from '@nestjs/common';
import { ArgsType, Field, Int } from '@nestjs/graphql';

/**
 * Optional pagination arguments shared by every list field.
 *
 * The CV is small, so lists are loaded in full (one batched query) and sliced in memory.
 * `first` + `offset` walk from the start; `last` takes the tail and cannot be combined with
 * the other two, which keeps the meaning unambiguous.
 */
@ArgsType()
export class PaginationArgs {
  @Field(() => Int, {
    nullable: true,
    description: 'Return at most the first N items, after `offset` has been skipped.',
  })
  first?: number | null;

  @Field(() => Int, {
    nullable: true,
    description: 'Return at most the last N items. Cannot be combined with `first` or `offset`.',
  })
  last?: number | null;

  @Field(() => Int, {
    nullable: true,
    description: 'Skip this many items from the start. Use alone or with `first`.',
  })
  offset?: number | null;
}

function assertCount(value: number | null | undefined, name: keyof PaginationArgs): void {
  if (value == null) return;
  if (!Number.isInteger(value) || value < 0) {
    throw new BadRequestException(`"${name}" must be a non-negative integer`);
  }
}

export function paginate<T>(items: readonly T[], args: PaginationArgs = {}): T[] {
  const { first, last, offset } = args;

  assertCount(first, 'first');
  assertCount(last, 'last');
  assertCount(offset, 'offset');

  if (first != null && last != null) {
    throw new BadRequestException('Use either "first" or "last", not both');
  }
  if (last != null && offset != null) {
    throw new BadRequestException('"offset" cannot be combined with "last"');
  }

  if (last != null) {
    return last === 0 ? [] : items.slice(-last);
  }

  const start = offset ?? 0;

  return first == null ? items.slice(start) : items.slice(start, start + first);
}
