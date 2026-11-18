import { groupByKey } from './group-by-key';

interface Row {
  parentId: number;
  name: string;
}

describe('groupByKey', () => {
  it('returns one bucket per key, in key order', () => {
    const rows: Row[] = [
      { parentId: 2, name: 'b' },
      { parentId: 1, name: 'a' },
      { parentId: 2, name: 'c' },
    ];

    expect(groupByKey([1, 2], rows, (row) => row.parentId)).toEqual([
      [{ parentId: 1, name: 'a' }],
      [
        { parentId: 2, name: 'b' },
        { parentId: 2, name: 'c' },
      ],
    ]);
  });

  it('preserves row order inside a bucket', () => {
    const rows: Row[] = [
      { parentId: 1, name: 'first' },
      { parentId: 1, name: 'second' },
    ];

    expect(groupByKey([1], rows, (row) => row.parentId)[0].map((row) => row.name)).toEqual([
      'first',
      'second',
    ]);
  });

  it('gives a key with no rows an empty array, not undefined', () => {
    // DataLoader rejects batch results that are missing or undefined for a requested key.
    expect(groupByKey([1, 2], [], (row: Row) => row.parentId)).toEqual([[], []]);
  });

  it('drops rows whose key was not requested', () => {
    const rows: Row[] = [
      { parentId: 1, name: 'wanted' },
      { parentId: 99, name: 'stray' },
    ];

    expect(groupByKey([1], rows, (row) => row.parentId)).toEqual([[rows[0]]]);
  });
});
