import { calculateAttendance, summarize } from '../calculations';

describe('attendance calculations', () => {
  test('distinguishes no classes from zero attendance', () => {
    expect(summarize(0, 0)).toEqual({ present: 0, absent: 0, total: 0, percentage: null });
    expect(calculateAttendance(0, 0)).toEqual({
      percentage: null,
      canMiss: 0,
      mustAttend: 0,
      projectedPercentage: null,
      requiredAfterMisses: 0,
    });
    expect(calculateAttendance(0, 1).percentage).toBe(0);
    expect(calculateAttendance(0, 1).mustAttend).toBe(3);
  });

  test.each([
    [3, 4, 75, 0, 0],
    [2, 4, 75, 0, 4],
    [4, 4, 75, 1, 0],
    [74, 100, 75, 0, 4],
    [75, 100, 75, 0, 0],
    [80, 100, 75, 6, 0],
    [4, 5, 80, 0, 0],
    [5, 5, 80, 1, 0],
    [8, 9, 80, 1, 0],
    [79, 100, 80, 0, 5],
  ])(
    '%i/%i at %i%% has safe misses %i and needs %i consecutive presents',
    (present, total, target, canMiss, mustAttend) => {
      expect(calculateAttendance(present, total, target)).toMatchObject({ canMiss, mustAttend });
    },
  );

  test('projects misses without changing the baseline counts', () => {
    expect(calculateAttendance(3, 4, 75, 1)).toEqual({
      percentage: 75,
      canMiss: 0,
      mustAttend: 0,
      projectedPercentage: 60,
      requiredAfterMisses: 3,
    });
    expect(calculateAttendance(0, 0, 75, 1)).toMatchObject({
      projectedPercentage: 0,
      requiredAfterMisses: 3,
    });
  });

  test('advice is minimal and safe over all small count combinations', () => {
    for (const target of [75, 80])
      for (let total = 1; total <= 60; total++)
        for (let present = 0; present <= total; present++) {
          const result = calculateAttendance(present, total, target);
          if (present * 100 >= target * total) {
            expect(present * 100).toBeGreaterThanOrEqual(target * (total + result.canMiss));
            expect(present * 100).toBeLessThan(target * (total + result.canMiss + 1));
          } else {
            expect((present + result.mustAttend) * 100).toBeGreaterThanOrEqual(
              target * (total + result.mustAttend),
            );
            expect((present + result.mustAttend - 1) * 100).toBeLessThan(
              target * (total + result.mustAttend - 1),
            );
          }
        }
  });

  test.each([
    [-1, 2],
    [3, 2],
    [1.5, 3],
    [1, -2],
    [NaN, 5],
    [1, Infinity],
    [0, Number.MAX_SAFE_INTEGER],
  ])('rejects invalid counts %s/%s', (present, total) => {
    expect(() => calculateAttendance(present, total)).toThrow(RangeError);
  });
  test.each([0, 100, -1, 75.5, NaN])('rejects invalid target %s', (target) =>
    expect(() => calculateAttendance(1, 2, target)).toThrow(RangeError),
  );
  test.each([-1, 0.1, Infinity, Number.MAX_SAFE_INTEGER])(
    'rejects invalid additional misses %s',
    (misses) => expect(() => calculateAttendance(1, 2, 75, misses)).toThrow(RangeError),
  );
});
