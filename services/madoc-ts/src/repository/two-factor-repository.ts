import { sql, type DatabasePoolConnectionType, type DatabaseTransactionConnectionType } from 'slonik';
import { randomUUID } from 'crypto';
import {
  credentialDigest,
  matchingStep,
  newFactorSecret,
  openFactor,
  randomCredential,
  sealFactor,
} from '../utility/two-factor-crypto';

type Connection = DatabasePoolConnectionType | DatabaseTransactionConnectionType;

interface FactorRow {
  secret: string | null;
  version: string;
  last_step: string | number;
  recovery_hashes: string[];
}

type ChallengePurpose = 'login' | 'setup';

interface ChallengeRow {
  user_id: number;
  secret: string | null;
  redirect: string | null;
}

export async function factorStatus(connection: Connection, userId: number) {
  return connection.maybeOne(sql<{
    eligible: boolean;
    global_admin: boolean;
    version: string | null;
    generation: string | null;
    required: boolean;
    reenrolment_required: boolean;
  }>`
    SELECT
      (u.role = 'global_admin' OR EXISTS (
        SELECT 1 FROM site_permission sp
        WHERE sp.user_id = u.id AND (sp.role = 'admin' OR EXISTS (
          SELECT 1 FROM jwt_site_scopes j
          WHERE j.site_id = sp.site_id AND j.role = sp.role AND j.scope = 'site.admin'
        ))
      )) AND NOT COALESCE(u.automated, false) AS eligible,
      u.role = 'global_admin' AS global_admin,
      CASE WHEN f.secret IS NOT NULL THEN f.version END AS version,
      f.version AS generation,
      COALESCE(f.reenrolment_required, false) AS reenrolment_required,
      (p.required_since IS NOT NULL) AS required
    FROM "user" u
    CROSS JOIN admin_two_factor_policy p
    LEFT JOIN user_two_factor f ON f.user_id = u.id
    WHERE u.id = ${userId} AND u.is_active
  `);
}

export async function currentFactorVersion(connection: Connection, userId: number) {
  return connection.maybeOne(sql<{
    version: string | null;
    enrolled: boolean;
    is_active: boolean;
    reenrolment_required: boolean;
  }>`
    SELECT f.version, (f.secret IS NOT NULL) AS enrolled, u.is_active,
           COALESCE(f.reenrolment_required, false) AS reenrolment_required
    FROM "user" u LEFT JOIN user_two_factor f ON f.user_id = u.id WHERE u.id = ${userId}
  `);
}

export async function recordTwoFactorAttempt(connection: Connection, userId: number) {
  const { attempts } = await connection.one(sql<{ attempts: number }>`
    INSERT INTO two_factor_attempt (user_id, window_start, attempts) VALUES (${userId}, now(), 1)
    ON CONFLICT (user_id) DO UPDATE SET
      attempts = CASE WHEN two_factor_attempt.window_start < now() - interval '10 minutes'
                      THEN 1 ELSE LEAST(two_factor_attempt.attempts + 1, 10) END,
      window_start = CASE WHEN two_factor_attempt.window_start < now() - interval '10 minutes'
                          THEN now() ELSE two_factor_attempt.window_start END
    RETURNING attempts
  `);
  return attempts <= 8;
}

export async function createFactorChallenge(
  connection: Connection,
  userId: number,
  slug: string,
  purpose: ChallengePurpose,
  redirect?: string
) {
  const credential = randomCredential();
  const secret = purpose === 'setup' ? newFactorSecret() : undefined;
  await connection.transaction(async transaction => {
    await transaction.query(sql`DELETE FROM two_factor_challenge WHERE expires_at <= now()`);
    await transaction.query(sql`
      INSERT INTO two_factor_challenge (digest, user_id, site_slug, purpose, expires_at, secret, redirect)
      VALUES (${credentialDigest(credential)}, ${userId}, ${slug}, ${purpose}, now() + interval '10 minutes',
              ${secret ? sealFactor(secret, userId) : null}, ${redirect ?? null})
    `);
  });
  return { credential, secret };
}

function challengeQuery(credential: string, slug: string, purpose: ChallengePurpose) {
  return sql<ChallengeRow>`
    SELECT user_id, secret, redirect FROM two_factor_challenge
    WHERE digest = ${credentialDigest(credential)} AND site_slug = ${slug}
      AND purpose = ${purpose} AND expires_at > now()
  `;
}

export function getFactorChallenge(
  connection: Connection,
  credential: string,
  slug: string,
  purpose: ChallengePurpose
) {
  return connection.maybeOne(challengeQuery(credential, slug, purpose));
}

function deleteChallenge(connection: Connection, credential: string) {
  return connection.query(sql`DELETE FROM two_factor_challenge WHERE digest = ${credentialDigest(credential)}`);
}

async function lockFactor(connection: Connection, userId: number) {
  return connection.maybeOne(sql<FactorRow>`SELECT * FROM user_two_factor WHERE user_id = ${userId} FOR UPDATE`);
}

function audit(connection: Connection, userId: number, event: string) {
  return connection.query(sql`INSERT INTO two_factor_audit (actor_id, event) VALUES (${userId}, ${event})`);
}

export async function confirmFactorSetup(
  connection: Connection,
  userId: number,
  slug: string,
  credential: string,
  code: string
) {
  if (!(await recordTwoFactorAttempt(connection, userId))) return;
  return connection.transaction(async transaction => {
    await transaction.query(sql`SELECT id FROM "user" WHERE id = ${userId} FOR UPDATE`);
    const challenge = await getFactorChallenge(transaction, credential, slug, 'setup');
    const status = await factorStatus(transaction, userId);
    if (
      !challenge?.secret ||
      challenge.user_id !== userId ||
      !status ||
      !(status.eligible || status.generation) ||
      status.version
    )
      return;
    const step = matchingStep(openFactor(challenge.secret, userId), code);
    if (step === undefined) return;
    const recoveryCodes = Array.from({ length: 10 }, randomCredential);
    const version = randomUUID();
    await transaction.query(sql`
      INSERT INTO user_two_factor (user_id, secret, version, last_step, recovery_hashes)
      VALUES (${userId}, ${challenge.secret}, ${version}, ${step}, ${sql.array(recoveryCodes.map(credentialDigest), 'text')})
      ON CONFLICT (user_id) DO UPDATE SET secret = EXCLUDED.secret, version = EXCLUDED.version,
        last_step = EXCLUDED.last_step, recovery_hashes = EXCLUDED.recovery_hashes, reenrolment_required = false
    `);
    await deleteChallenge(transaction, credential);
    await transaction.query(sql`DELETE FROM two_factor_attempt WHERE user_id = ${userId}`);
    await audit(transaction, userId, 'enrolled');
    return { version, recoveryCodes };
  });
}

export async function verifyLoginFactor(connection: Connection, credential: string, slug: string, code: string) {
  const challenge = await getFactorChallenge(connection, credential, slug, 'login');
  if (!challenge || !(await recordTwoFactorAttempt(connection, challenge.user_id))) return;
  const userId = challenge.user_id;
  return connection.transaction(async transaction => {
    const factor = await lockFactor(transaction, userId);
    const current = await getFactorChallenge(transaction, credential, slug, 'login');
    if (!factor?.secret || !current || current.user_id !== userId || !(await factorStatus(transaction, userId))) return;
    const step = /^\d{6}$/.test(code) ? matchingStep(openFactor(factor.secret, userId), code) : undefined;
    if (step !== undefined && step > Number(factor.last_step)) {
      await transaction.query(sql`UPDATE user_two_factor SET last_step = ${step} WHERE user_id = ${userId}`);
      await deleteChallenge(transaction, credential);
      await transaction.query(sql`DELETE FROM two_factor_attempt WHERE user_id = ${userId}`);
      return { userId, version: factor.version, generation: factor.version, redirect: current.redirect };
    }

    const hash = credentialDigest(code);
    if (factor.recovery_hashes.includes(hash)) {
      // Recovery proves control of the account and replaces the lost authenticator through enrolment.
      const generation = await clearFactor(transaction, userId, true);
      await transaction.query(sql`DELETE FROM two_factor_attempt WHERE user_id = ${userId}`);
      await audit(transaction, userId, 'recovered');
      return { userId, version: undefined, generation, redirect: current.redirect };
    }
  });
}

export async function changeTwoFactorPolicy(
  connection: Connection,
  actorId: number,
  version: string,
  required: boolean
) {
  return connection.transaction(async transaction => {
    const factor = await lockFactor(transaction, actorId);
    const status = await factorStatus(transaction, actorId);
    if (!status?.global_admin || !status.eligible || !factor?.secret || factor.version !== version) return false;
    await transaction.query(sql`
      UPDATE admin_two_factor_policy
      SET required_since = CASE WHEN ${required} THEN COALESCE(required_since, now()) ELSE NULL END
    `);
    await audit(transaction, actorId, required ? 'required' : 'optional');
    return true;
  });
}

async function clearFactor(connection: Connection, userId: number, reenrolmentRequired: boolean) {
  const version = randomUUID();
  await connection.query(sql`
    UPDATE user_two_factor SET secret = NULL, version = ${version}, last_step = 0, recovery_hashes = '{}',
        reenrolment_required = ${reenrolmentRequired}
    WHERE user_id = ${userId}
  `);
  // A challenge issued against the previous factor cannot be reused after recovery or removal.
  await connection.query(sql`DELETE FROM two_factor_challenge WHERE user_id = ${userId}`);
  return version;
}

export async function removeFactor(connection: Connection, userId: number, version: string, code: string) {
  if (!(await recordTwoFactorAttempt(connection, userId))) return;
  return connection.transaction(async transaction => {
    const factor = await lockFactor(transaction, userId);
    if (!factor?.secret || factor.version !== version) return;
    await transaction.query(sql`SELECT singleton FROM admin_two_factor_policy FOR UPDATE`);
    const status = await factorStatus(transaction, userId);
    if (!status || (status.eligible && status.required)) return;
    const step = matchingStep(openFactor(factor.secret, userId), code);
    if (step === undefined || step <= Number(factor.last_step)) return;
    const generation = await clearFactor(transaction, userId, false);
    await transaction.query(sql`DELETE FROM two_factor_attempt WHERE user_id = ${userId}`);
    await audit(transaction, userId, 'removed');
    return generation;
  });
}
