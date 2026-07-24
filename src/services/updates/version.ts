export function parseVersion(value: string): number[] | null {
  if (!/^\d+(\.\d+){0,2}$/.test(value)) return null;
  const parts = value.split('.').map(Number);
  return parts.every(Number.isSafeInteger) ? parts : null;
}
export function isVersionLower(current: string, minimum: string): boolean {
  const a = parseVersion(current),
    b = parseVersion(minimum);
  if (!a || !b) return false;
  for (let index = 0; index < 3; index++) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference < 0;
  }
  return false;
}
