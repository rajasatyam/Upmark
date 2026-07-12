const configured = process.env.EXPO_PUBLIC_ERP_ORIGIN || 'https://erp.akgec.ac.in';
const parsed = new URL(configured);
if (
  parsed.protocol !== 'https:' ||
  parsed.username ||
  parsed.password ||
  parsed.pathname !== '/' ||
  parsed.search ||
  parsed.hash
) {
  throw new Error('ERP origin must be a plain HTTPS origin.');
}
export const ERP_ORIGIN = parsed.origin;
