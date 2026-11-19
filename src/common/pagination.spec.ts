import { BadRequestException } from '@nestjs/common';
import { paginate } from './pagination';

const items = ['a', 'b', 'c', 'd', 'e'];

describe('paginate', () => {
  it('returns everything when no arguments are given', () => {
    expect(paginate(items)).toEqual(items);
    expect(paginate(items, {})).toEqual(items);
  });

  it('returns the first N items', () => {
    expect(paginate(items, { first: 2 })).toEqual(['a', 'b']);
    expect(paginate(items, { first: 99 })).toEqual(items);
    expect(paginate(items, { first: 0 })).toEqual([]);
  });

  it('returns the last N items', () => {
    expect(paginate(items, { last: 2 })).toEqual(['d', 'e']);
    expect(paginate(items, { last: 99 })).toEqual(items);
    expect(paginate(items, { last: 0 })).toEqual([]);
  });

  it('skips offset items from the start', () => {
    expect(paginate(items, { offset: 2 })).toEqual(['c', 'd', 'e']);
    expect(paginate(items, { offset: 2, first: 2 })).toEqual(['c', 'd']);
    expect(paginate(items, { offset: 99 })).toEqual([]);
  });

  it('rejects negative or non-integer bounds', () => {
    expect(() => paginate(items, { first: -1 })).toThrow(BadRequestException);
    expect(() => paginate(items, { last: -1 })).toThrow(BadRequestException);
    expect(() => paginate(items, { offset: -1 })).toThrow(BadRequestException);
    expect(() => paginate(items, { first: 1.5 })).toThrow(/"first" must be a non-negative integer/);
  });

  it('rejects contradictory arguments instead of guessing', () => {
    expect(() => paginate(items, { first: 1, last: 1 })).toThrow(
      /either "first" or "last", not both/,
    );
    expect(() => paginate(items, { last: 1, offset: 1 })).toThrow(
      /"offset" cannot be combined with "last"/,
    );
  });
});
