export function getStudentBarcode(username: string): string | null {
  if (username.length <= 3) return null;
  const value = username.slice(0, -3).toUpperCase();
  return /^[0-9A-Z .\-$/+%]+$/.test(value) ? value : null;
}
