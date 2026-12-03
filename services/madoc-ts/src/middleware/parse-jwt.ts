import { DEFAULT_TOKEN_REFRESH } from '../config';
import { isCurrentTwoFactorSession, securityPath } from '../utility/two-factor-session';
import { RouteMiddleware } from '../types/route-middleware';
import { NotAuthorized } from '../utility/errors/not-authorized';
import { NotFound } from '../utility/errors/not-found';
import { getJwtCookies } from '../utility/get-jwt-cookies';
import { getToken } from '../utility/get-token';
import { parseJWT } from '../utility/parse-jwt';
import { verifySignedToken } from '../utility/verify-signed-token';
import { errorHandler } from './error-handler';

export const parseJwt: RouteMiddleware<{ slug?: string }> = async (context, next) => {
  const slug = context.params ? context.params.slug : undefined;
  const asUser =
    context.request.headers['x-madoc-site-id'] || context.request.headers['x-madoc-user-id']
      ? {
          userId: context.request.headers['x-madoc-user-id']
            ? Number(context.request.headers['x-madoc-user-id'])
            : undefined,
          siteId: context.request.headers['x-madoc-site-id']
            ? Number(context.request.headers['x-madoc-site-id'])
            : undefined,
          userName: context.get('x-madoc-user-name') || undefined,
        }
      : undefined;

  if (asUser && asUser.userId && asUser.siteId && !asUser.userName) {
    try {
      const user = await context.siteManager.getSiteUserById(asUser.userId, asUser.siteId);
      if (user) {
        asUser.userName = user.name;
      }
    } catch (err) {
      // no-op
    }
  }

  // Only from the context of the Madoc site /s/{slug}/madoc
  if (slug) {
    const cookieName = context.externalConfig.cookieName || 'madoc';
    const refreshWindow = context.externalConfig.tokenRefresh || DEFAULT_TOKEN_REFRESH; // 24 hours.
    const cookie = context.cookies.get(`${cookieName}/${slug}`, { signed: process.env.NODE_ENV !== 'test' });

    if (cookie) {
      const token = await verifySignedToken(cookie);
      const parsed = token && parseJWT(token);
      if (token && parsed?.scope.length && (await isCurrentTwoFactorSession(context.connection, token))) {
        if (parsed.twoFactor?.restricted) {
          const path = securityPath(slug);
          const accountPath = context.path === path || context.path === `${path}/challenge`;
          if (!accountPath && context.path !== `/s/${encodeURIComponent(slug)}/logout`) {
            if (context.method !== 'GET' && context.method !== 'HEAD') throw new NotFound();
            context.redirect(path);
            return;
          }
        }
        context.state.jwt = parsed;
        return next();
      }

      const expiredToken = !token && (await verifySignedToken(cookie, true));
      if (expiredToken) {
        const refreshed = await context.siteManager
          .refreshExpiredToken(expiredToken.token, refreshWindow)
          .catch(error => {
            if (!(error instanceof NotFound)) throw error;
          });
        if (refreshed?.hasExpired && refreshed.canRefresh && refreshed.details) {
          const { lastToken, cookiesToAdd } = await getJwtCookies(
            context,
            { ...refreshed.details.user, sites: refreshed.details.sites },
            refreshed.siteId
          );
          for (const newCookie of cookiesToAdd) {
            context.cookies.set(newCookie.name, newCookie.value, newCookie.options);
          }
          const token = lastToken && (await verifySignedToken(lastToken));
          if (token) context.state.jwt = parseJWT(token);
          return next();
        }
      }

      context.cookies.set(`${cookieName}/${slug}`, '', {
        signed: true,
        path: `/s/${slug}`,
        expires: new Date(0),
        overwrite: true,
      });
      return next();
    }
  }

  if (context.request.path === '/' || context.request.path.startsWith('/auth/')) {
    return next();
  }

  // The gateway validates bearer tokens first. Check again here for direct requests and revocations.
  const jwt = getToken(context);
  const token = jwt && (await verifySignedToken(jwt));
  if (token && !token.payload.two_factor?.restricted && (await isCurrentTwoFactorSession(context.connection, token))) {
    context.state.jwt = parseJWT(token, asUser);
    context.state.user = context.state.jwt?.user;
    await errorHandler(context, next);
    return;
  }

  if (!slug) {
    // If we get to here, no valid token on a non-madoc endpoint.
    throw new NotAuthorized();
  }

  await next();
};
