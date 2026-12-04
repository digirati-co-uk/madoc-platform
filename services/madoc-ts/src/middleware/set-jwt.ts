import { RouteMiddleware } from '../types/route-middleware';
import { getJwtCookies } from '../utility/get-jwt-cookies';

export const setJwt: RouteMiddleware<{ slug?: string }> = async (context, next) => {
  await next();

  // If a user has been set, but no JWT is available...
  // Maybe also check if 404?
  if (context.params && /*context.params.slug &&*/ context.state.authenticatedUser && !context.state.jwt) {
    // Then set the cookies, so that the JWT can be parsed in future requests.
    // This indicates that the application has authenticated the user, but not yet assigned permissions.
    const user = context.state.authenticatedUser;

    const { cookiesToAdd, siteIds } = await getJwtCookies(context, user);

    // A fresh sign-in replaces the browser's previous installation-wide session.
    if (user.twoFactor) {
      const prefix = context.externalConfig.cookieName || 'madoc';
      const oldSlugs = (context.cookies.get('madoc-sites', { signed: true }) || '').split(',');
      for (const slug of oldSlugs) {
        if (slug && !siteIds?.includes(slug)) {
          context.cookies.set(`${prefix}/${slug}`, '', {
            path: `/s/${slug}`,
            signed: true,
            expires: new Date(0),
            overwrite: true,
          });
        }
      }
    }

    for (const cookie of cookiesToAdd) {
      context.cookies.set(cookie.name, cookie.value, cookie.options);
    }

    if (siteIds) {
      context.cookies.set('madoc-sites', siteIds.join(','), {
        overwrite: true,
        signed: true,
        httpOnly: false,
      });
    }
  }
};
