import { isVersionLower, parseVersion } from '../version';

describe('minimum native version', () => {
  test.each([
    ['1.2', '1.2.0', false],
    ['1.2', '1.2.1', true],
    ['1.9.9', '2.0', true],
    ['2.0', '1.99.99', false],
    ['1.10', '1.9', false],
    ['2.0.0', '2.0.0', false],
  ])('compares %s against %s', (current, minimum, expected) =>
    expect(isVersionLower(current, minimum)).toBe(expected),
  );
  test.each(['', '2-beta', '2.0.0.1', '1.-1', 'Infinity', '9007199254740992'])(
    'rejects invalid policy %s without bricking startup',
    (value) => {
      expect(parseVersion(value)).toBeNull();
      expect(isVersionLower('1.0.0', value)).toBe(false);
    },
  );
});
