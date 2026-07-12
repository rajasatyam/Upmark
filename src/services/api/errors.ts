import { isAxiosError } from 'axios';

export class SessionRequiredError extends Error {
  constructor(message = 'Your session needs renewal. Sign in to synchronize again.') {
    super(message);
    this.name = 'SessionRequiredError';
  }
}
export class InvalidResponseError extends Error {
  constructor(detail: string) {
    super(`The ERP returned unexpected ${detail}. Please try again or contact support.`);
    this.name = 'InvalidResponseError';
  }
}
export function isUnauthorized(error: unknown) {
  return isAxiosError(error) && error.response?.status === 401;
}
export function isRejectedLogin(error: unknown) {
  return isAxiosError(error) && [400, 401, 403].includes(error.response?.status ?? 0);
}
export function errorMessage(error: unknown): string {
  if (
    error instanceof SessionRequiredError ||
    error instanceof InvalidResponseError ||
    error instanceof RangeError
  )
    return error.message;
  if (isAxiosError(error)) {
    if (error.response?.status === 429)
      return 'The ERP is busy. Wait a moment before trying again.';
    if (isRejectedLogin(error))
      return 'The ERP rejected the request. Check your credentials or sign in again.';
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT')
      return 'The ERP took too long to respond. Please try again.';
    if (!error.response)
      return 'Unable to reach the ERP. Check your connection; saved data is still available.';
    return `The ERP could not complete this request (${error.response.status}). Please try again.`;
  }
  return 'Something went wrong. Please try again.';
}
