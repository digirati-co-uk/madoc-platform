import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { Secret, TOTP } from 'otpauth';

export const TOTP_PERIOD = 30;

function encryptionKey() {
  const encoded = process.env.MADOC_TWO_FACTOR_KEY;
  const key = encoded ? Buffer.from(encoded, 'base64') : Buffer.alloc(0);
  if (key.length !== 32) throw new Error('MADOC_TWO_FACTOR_KEY must contain a base64-encoded 32-byte key');
  return key;
}

export function twoFactorConfigured() {
  try {
    encryptionKey();
    return true;
  } catch {
    return false;
  }
}

export function sealFactor(secret: string, userId: number) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  cipher.setAAD(Buffer.from(String(userId)));
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map(part => part.toString('base64')).join('.');
}

export function openFactor(value: string, userId: number) {
  const [iv, tag, ciphertext] = value.split('.').map(part => Buffer.from(part, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), iv);
  decipher.setAAD(Buffer.from(String(userId)));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

export function newFactorSecret() {
  return new Secret({ size: 20 }).base32;
}

export function authenticator(secret: string, label = 'Admin', issuer = 'Madoc') {
  return new TOTP({
    issuer,
    label,
    secret: Secret.fromBase32(secret),
    algorithm: 'SHA1',
    digits: 6,
    period: TOTP_PERIOD,
  });
}

export function matchingStep(secret: string, code: string, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return undefined;
  const delta = authenticator(secret).validate({ token: code, window: 1, timestamp: now });
  return delta === null ? undefined : Math.floor(now / (TOTP_PERIOD * 1000)) + delta;
}

export function randomCredential() {
  return randomBytes(24).toString('base64url');
}

export function credentialDigest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}
