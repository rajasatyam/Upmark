import type { AttendanceTotals } from '@/types/domain';

export function summarize(present: number, total: number): AttendanceTotals {
  validateCounts(present, total);
  return {
    present,
    total,
    absent: total - present,
    percentage: total ? (100 * present) / total : null,
  };
}

function validateCounts(present: number, total: number) {
  if (
    !Number.isSafeInteger(total) ||
    !Number.isSafeInteger(present) ||
    present < 0 ||
    total < present ||
    total > Number.MAX_SAFE_INTEGER / 100
  ) {
    throw new RangeError(
      'Attendance counts must be nonnegative integers with present no greater than total.',
    );
  }
}

export function calculateAttendance(
  present: number,
  total: number,
  target = 75,
  additionalMisses = 0,
) {
  validateCounts(present, total);
  if (!Number.isInteger(target) || target <= 0 || target >= 100)
    throw new RangeError('Target must be an integer between 1 and 99.');
  if (!Number.isSafeInteger(additionalMisses) || additionalMisses < 0)
    throw new RangeError('Additional misses must be a nonnegative integer.');
  const projectedTotal = total + additionalMisses;
  validateCounts(present, projectedTotal);
  return {
    percentage: total ? (100 * present) / total : null,
    canMiss: Math.max(0, Math.floor((100 * present - target * total) / target)),
    mustAttend: Math.max(0, Math.ceil((target * total - 100 * present) / (100 - target))),
    projectedPercentage: projectedTotal ? (100 * present) / projectedTotal : null,
    requiredAfterMisses: Math.max(
      0,
      Math.ceil((target * projectedTotal - 100 * present) / (100 - target)),
    ),
  };
}
