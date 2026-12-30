import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { ACCESS_TOKEN_TTL_SECONDS } from '@mogzit/contracts';

// HS256 only. The header is compared as a whole, so a token cannot choose its algorithm.
const HEADER = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url');

const sign = (input: string, key: string) => createHmac('sha256', key).update(input).digest();

export interface AccessClaims {
  sub: string;
  /** Session family, checked on every request so that revocation is immediate. */
  sid: string;
}

export function signAccessToken({ sub, sid }: AccessClaims, key: string): string {
  const exp = Math.floor(Date.now() / 1000) + ACCESS_TOKEN_TTL_SECONDS;
  const body = `${HEADER}.${Buffer.from(JSON.stringify({ sub, sid, exp })).toString('base64url')}`;
  return `${body}.${sign(body, key).toString('base64url')}`;
}

export function verifyAccessToken(token: string, key: string): AccessClaims | null {
  const [header, payload, signature, extra] = token.split('.');
  if (header !== HEADER || !payload || !signature || extra !== undefined) return null;
  const expected = sign(`${header}.${payload}`, key);
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  // Signed by us, so the shape is known.
  const { sub, sid, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
    sub: string;
    sid: string;
    exp: number;
  };
  return exp > Date.now() / 1000 ? { sub, sid } : null;
}

export const newRefreshToken = () => randomBytes(32).toString('base64url');

/** A fast hash is enough: the token is 256 random bits, not a guessable secret. */
export const hashRefreshToken = (token: string) => createHash('sha256').update(token).digest('hex');
