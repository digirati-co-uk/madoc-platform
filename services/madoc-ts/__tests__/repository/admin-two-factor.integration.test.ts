import { createPool, sql } from 'slonik';
import {
  changeTwoFactorPolicy,
  confirmFactorSetup,
  createFactorChallenge,
  factorStatus,
  getFactorChallenge,
  removeFactor,
  verifyLoginFactor,
} from '../../src/repository/two-factor-repository';
import type { ServerContext } from '../../src/types/route-middleware';
import { authenticator } from '../../src/utility/two-factor-crypto';
import {
  beginTwoFactorSignIn,
  isCurrentTwoFactorSession,
  newTwoFactorSession,
} from '../../src/utility/two-factor-session';
import type { TokenReturn } from '../../src/utility/verify-signed-token';

const databaseUrl = process.env.MADOC_2FA_TEST_DATABASE_URL;
const describeWithPostgres = databaseUrl ? describe : describe.skip;

describeWithPostgres('admin two-factor PostgreSQL state transitions', () => {
  const userId = 99001;
  const administratorId = 99002;
  const automatedId = 99003;
  const slug = 'test';
  const originalKey = process.env.MADOC_TWO_FACTOR_KEY;
  let connection: ReturnType<typeof createPool>;
  let now = 1_800_000_000_000;

  function userToken(session?: TokenReturn['payload']['two_factor']): TokenReturn {
    return { payload: { sub: `urn:madoc:user:${userId}`, two_factor: session } } as TokenReturn;
  }

  beforeAll(async () => {
    process.env.MADOC_TWO_FACTOR_KEY = Buffer.alloc(32, 11).toString('base64');
    connection = createPool(databaseUrl!);
    await connection.query(sql`
      INSERT INTO "user" (id, role, is_active, automated)
      VALUES (${userId}, 'global_admin', true, false), (${administratorId}, 'site_user', true, false),
             (${automatedId}, 'global_admin', true, true)
    `);
    await connection.query(
      sql`INSERT INTO site_permission (site_id, user_id, role) VALUES (1, ${administratorId}, 'admin')`
    );
    jest.spyOn(Date, 'now').mockImplementation(() => now);
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    if (originalKey === undefined) delete process.env.MADOC_TWO_FACTOR_KEY;
    else process.env.MADOC_TWO_FACTOR_KEY = originalKey;
    if (!connection) return;
    await connection.query(sql`UPDATE admin_two_factor_policy SET required_since = NULL`);
    await connection.query(sql`DELETE FROM two_factor_audit WHERE actor_id = ${userId}`);
    await connection.query(sql`DELETE FROM site_permission WHERE user_id = ${administratorId}`);
    await connection.query(sql`DELETE FROM "user" WHERE id IN (${userId}, ${administratorId}, ${automatedId})`);
    await connection.end();
  });

  test('enrols, restricts the next admin login, consumes codes once, and revokes proof on recovery', async () => {
    expect(await factorStatus(connection, automatedId)).toMatchObject({ eligible: false, required: false });
    expect(await factorStatus(connection, administratorId)).toMatchObject({ eligible: true, required: false });
    expect(await isCurrentTwoFactorSession(connection, userToken())).toBe(true);
    expect(await changeTwoFactorPolicy(connection, userId, 'unenrolled', true)).toBe(false);

    const { credential, secret } = await createFactorChallenge(connection, userId, slug, 'setup');
    const auth = authenticator(secret!);
    expect(await getFactorChallenge(connection, credential, 'another-site', 'setup')).toBeNull();
    expect(await getFactorChallenge(connection, credential, slug, 'login')).toBeNull();
    await expect(confirmFactorSetup(connection, userId, slug, credential, 'wrong')).resolves.toBeUndefined();
    const enrolled = await confirmFactorSetup(connection, userId, slug, credential, auth.generate({ timestamp: now }));
    expect(enrolled?.recoveryCodes).toHaveLength(10);
    const factor = await connection.one(sql<{ secret: string; recovery_hashes: string[] }>`
      SELECT secret, recovery_hashes FROM user_two_factor WHERE user_id = ${userId}
    `);
    expect(factor.secret).not.toContain(secret);
    expect(factor.recovery_hashes).not.toContain(enrolled?.recoveryCodes[0]);
    expect(await isCurrentTwoFactorSession(connection, userToken())).toBe(false);

    const authContext = { externalConfig: {} };
    const proof = newTwoFactorSession(authContext, enrolled!.version);
    expect(await isCurrentTwoFactorSession(connection, userToken(proof))).toBe(true);
    expect(await changeTwoFactorPolicy(connection, administratorId, enrolled!.version, true)).toBe(false);
    expect(await changeTwoFactorPolicy(connection, userId, enrolled!.version, true)).toBe(true);

    const redirect = jest.fn();
    const context = { connection, redirect, state: {}, externalConfig: {} } as unknown as ServerContext;
    await beginTwoFactorSignIn(
      context,
      {
        id: administratorId,
        name: 'Site admin',
        role: 'site_user',
        sites: [{ id: 1, slug, title: 'Test site', role: 'admin' }],
      },
      slug,
      '/s/test/admin'
    );
    expect(redirect).toHaveBeenCalledWith('/s/test/security');
    expect(context.state.authenticatedUser?.twoFactor?.restricted).toBe(true);
    expect(
      await removeFactor(connection, userId, enrolled!.version, auth.generate({ timestamp: now }))
    ).toBeUndefined();

    const login = await createFactorChallenge(connection, userId, slug, 'login', '/s/test/admin');
    await expect(
      verifyLoginFactor(connection, login.credential, slug, auth.generate({ timestamp: now }))
    ).resolves.toBeUndefined();

    now += 30_000;
    const code = auth.generate({ timestamp: now });
    const otherLogin = await createFactorChallenge(connection, userId, slug, 'login');
    const concurrent = await Promise.all([
      verifyLoginFactor(connection, login.credential, slug, code),
      verifyLoginFactor(connection, otherLogin.credential, slug, code),
    ]);
    expect(concurrent.filter(Boolean)).toHaveLength(1);

    expect(await changeTwoFactorPolicy(connection, userId, enrolled!.version, false)).toBe(true);
    const recovery = await createFactorChallenge(connection, userId, slug, 'login');
    const unused = await createFactorChallenge(connection, userId, slug, 'login');
    const recovered = await verifyLoginFactor(connection, recovery.credential, slug, enrolled!.recoveryCodes[0]);
    expect(recovered).toMatchObject({ userId, version: undefined });
    expect(recovered?.generation).not.toBe(enrolled!.version);
    expect(await getFactorChallenge(connection, unused.credential, slug, 'login')).toBeNull();
    await expect(
      verifyLoginFactor(connection, recovery.credential, slug, enrolled!.recoveryCodes[0])
    ).resolves.toBeUndefined();
    expect(await isCurrentTwoFactorSession(connection, userToken(proof))).toBe(false);
    expect(await isCurrentTwoFactorSession(connection, userToken())).toBe(false);

    await beginTwoFactorSignIn(
      context,
      {
        id: userId,
        name: 'Global admin',
        role: 'global_admin',
        sites: [{ id: 1, slug, title: 'Test site', role: 'admin' }],
      },
      slug
    );
    const recoveredSession = context.state.authenticatedUser?.twoFactor;
    expect(recoveredSession?.restricted).toBe(true);
    expect(await isCurrentTwoFactorSession(connection, userToken(recoveredSession))).toBe(true);
    expect(await isCurrentTwoFactorSession(connection, userToken({ ...recoveredSession!, restricted: false }))).toBe(
      false
    );

    const replacement = await createFactorChallenge(connection, userId, slug, 'setup');
    const replacementCode = authenticator(replacement.secret!).generate({ timestamp: now });
    const replacementFactor = await confirmFactorSetup(
      connection,
      userId,
      slug,
      replacement.credential,
      replacementCode
    );
    expect(replacementFactor?.version).not.toBe(enrolled!.version);
    expect(await changeTwoFactorPolicy(connection, userId, replacementFactor!.version, false)).toBe(true);
    now += 30_000;
    const removalCode = authenticator(replacement.secret!).generate({ timestamp: now });
    expect(await removeFactor(connection, userId, replacementFactor!.version, removalCode)).toEqual(expect.any(String));
    expect(await factorStatus(connection, userId)).toMatchObject({ version: null, required: false });
  });
});
