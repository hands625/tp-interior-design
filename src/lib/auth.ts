import crypto from 'crypto';
import { cookies } from 'next/headers';

export const TEAM_COOKIE_NAME = 'tp_interior_team_session';

function getSessionSecret(): string {
  return process.env.APP_SESSION_SECRET || 'fallback-dev-only-change-in-env';
}

export function getExpectedPin(): string {
  return (process.env.APP_ACCESS_PIN || '123456').trim();
}

function signPayload(payload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('hex');
}

export function createTeamSessionToken(): string {
  const issuedAt = String(Date.now());
  const sig = signPayload(issuedAt);
  return `${issuedAt}.${sig}`;
}

export function verifyTeamSessionToken(token: string | undefined | null): boolean {
  if (!token || !token.includes('.')) return false;
  const [issuedAt, sig] = token.split('.');
  if (!issuedAt || !sig) return false;

  const expectedSig = signPayload(issuedAt);
  const bufA = Buffer.from(sig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length) return false;

  if (!crypto.timingSafeEqual(bufA, bufB)) return false;

  // Berlaku 14 hari
  const ageMs = Date.now() - Number(issuedAt);
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > 14 * 24 * 60 * 60 * 1000) {
    return false;
  }
  return true;
}

export function verifyPinInput(pin: string): boolean {
  const expected = getExpectedPin();
  const provided = pin.trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isTeamAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(TEAM_COOKIE_NAME)?.value;
  return verifyTeamSessionToken(token);
}
