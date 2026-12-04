import { DEFAULT_TOKEN_EXPIRY } from '../config';
import { createFactorChallenge, currentFactorVersion, factorStatus } from '../repository/two-factor-repository';
import type { AuthenticatedUser } from '../types/authenticated-user';
import type { ServerContext } from '../types/route-middleware';
import type { TwoFactorSession } from '../types/two-factor';
import type { TokenReturn } from './verify-signed-token';
import { NotFound } from './errors/not-found';
import type { DatabasePoolConnectionType } from 'slonik';

export const TWO_FACTOR_RECENT_SECONDS = 15 * 60;
export const secondsNow = () => Math.floor(Date.now() / 1000);

export function securityPath(slug: string) {
  return `/s/${encodeURIComponent(slug)}/security`;
}

export function safeAccountRedirect(value: unknown, fallback: string) {
  return typeof value === 'string' && /^\/(?![\/\\])/.test(value) && !/[\\\x00-\x20]/.test(value) ? value : fallback;
}

export function newTwoFactorSession(
  context: { externalConfig: { tokenExpires?: number } },
  factorVersion?: string,
  generation = factorVersion
): TwoFactorSession {
  const authenticatedAt = secondsNow();
  return {
    authenticatedAt,
    generation,
    expiresAt: authenticatedAt + (context.externalConfig.tokenExpires || DEFAULT_TOKEN_EXPIRY),
    ...(factorVersion ? { factorVersion, verifiedAt: authenticatedAt } : {}),
  };
}

export function challengeCookie(context: ServerContext, slug: string, purpose: 'login' | 'setup', credential?: string) {
  const name = `madoc-2fa-${purpose}`;
  const options = { signed: true, httpOnly: true, sameSite: 'lax' as const, path: securityPath(slug) };
  if (credential === undefined) return context.cookies.get(name, options);
  context.cookies.set(name, credential, {
    ...options,
    ...(credential ? { maxAge: 600_000 } : { expires: new Date(0) }),
    overwrite: true,
  });
}

export async function beginTwoFactorSignIn(
  context: ServerContext,
  user: AuthenticatedUser,
  slug?: string,
  redirect?: string
) {
  const status = await factorStatus(context.connection, user.id);
  if (!status) throw new NotFound();

  const landing = user.sites.find(site => site.slug === slug)?.slug || user.sites[0]?.slug;
  const fallback = landing ? `/s/${landing}` : '/';
  const next = safeAccountRedirect(redirect, fallback);
  if (status.version) {
    if (!landing) throw new NotFound();
    const { credential } = await createFactorChallenge(context.connection, user.id, landing, 'login', next);
    challengeCookie(context, landing, 'login', credential);
    context.redirect(`${securityPath(landing)}/challenge`);
    return;
  }

  const restricted = status.reenrolment_required || (status.required && status.eligible);
  if (restricted && !landing) throw new NotFound();
  context.state.jwt = undefined;
  context.state.authenticatedUser = {
    ...user,
    twoFactor:
      status.eligible || status.generation
        ? { ...newTwoFactorSession(context, undefined, status.generation ?? undefined), restricted }
        : undefined,
  };
  context.redirect(restricted && landing ? securityPath(landing) : next);
}

export async function isCurrentTwoFactorSession(connection: DatabasePoolConnectionType, token: TokenReturn) {
  if (token.payload.service || (token.payload.scope === 'dev.bundle' && !token.payload.two_factor)) return true;
  const userId = Number(token.payload.sub?.match(/^urn:madoc:user:(\d+)$/)?.[1]);
  if (!Number.isSafeInteger(userId) || userId < 1) return false;
  const session = token.payload.two_factor;
  if (session && session.expiresAt <= secondsNow()) return false;

  const factor = await currentFactorVersion(connection, userId);
  if (!factor?.is_active) return false;
  if (!factor.version) return !session?.generation && !session?.factorVersion;
  if (session?.generation !== factor.version) return false;
  if (factor.enrolled) return session.factorVersion === factor.version;
  return !session.factorVersion && (!factor.reenrolment_required || session.restricted === true);
}
