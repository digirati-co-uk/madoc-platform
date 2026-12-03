import {
  authenticator,
  matchingStep,
  newFactorSecret,
  openFactor,
  sealFactor,
} from '../../src/utility/two-factor-crypto';
import { safeAccountRedirect } from '../../src/utility/two-factor-session';

describe('admin two-factor helpers', () => {
  const originalKey = process.env.MADOC_TWO_FACTOR_KEY;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.MADOC_TWO_FACTOR_KEY;
    else process.env.MADOC_TWO_FACTOR_KEY = originalKey;
  });

  test('matches the RFC 6238 SHA-1 example, accepts clock drift and rejects stale codes', () => {
    const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    const code = authenticator(secret).generate({ timestamp: 59_000 });
    expect(code).toBe('287082');
    expect(matchingStep(secret, code, 59_000)).toBe(1);
    expect(matchingStep(secret, code, 60_000)).toBe(1);
    expect(matchingStep(secret, code, 90_000)).toBeUndefined();
    expect(matchingStep(secret, 'recovery key', 59_000)).toBeUndefined();
  });

  test('encrypts secrets with unique nonces and binds ciphertext to the account', () => {
    process.env.MADOC_TWO_FACTOR_KEY = Buffer.alloc(32, 7).toString('base64');
    const secret = newFactorSecret();
    const ciphertext = sealFactor(secret, 19);
    expect(ciphertext).not.toBe(sealFactor(secret, 19));
    expect(openFactor(ciphertext, 19)).toBe(secret);
    expect(() => openFactor(ciphertext, 20)).toThrow();
  });

  test.each(['//other.example/', '/\\other.example/', '/\rsite', 'https://other.example/'])(
    'rejects unsafe return destinations (%s)',
    destination => {
      expect(safeAccountRedirect(destination, '/s/site')).toBe('/s/site');
      expect(safeAccountRedirect('/s/site/admin?tab=users', '/')).toBe('/s/site/admin?tab=users');
    }
  );
});
