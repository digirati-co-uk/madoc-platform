import { factorStatus } from '../../repository/two-factor-repository';
import { safeAccountRedirect, securityPath } from '../../utility/two-factor-session';
import { UserSite } from '../../extensions/site-manager/types';
import { RouteMiddleware } from '../../types/route-middleware';
import { getJwtCookies } from '../../utility/get-jwt-cookies';

export const loginRefresh: RouteMiddleware = async context => {
  const landing = `/s/${context.params.slug}`;
  const next = safeAccountRedirect(context.query.redirect, landing);
  const jwt = context.state.jwt;
  if (!jwt?.user.id || jwt.user.service) {
    context.redirect(`${landing}/login?redirect=${encodeURIComponent(next)}`);
    return;
  }

  const factor = await factorStatus(context.connection, jwt.user.id);
  if (
    !factor ||
    jwt.twoFactor?.restricted ||
    (factor.version && !jwt.twoFactor?.factorVersion) ||
    (factor.eligible && factor.required && !jwt.twoFactor?.factorVersion)
  ) {
    context.redirect(securityPath(context.params.slug));
    return;
  }

  const siteCookies = context.cookies.get('madoc-sites') || '';
  const sites = siteCookies.split(',');
  const userResp = await context.siteManager.getUserAndSites(jwt.user.id);

  if (!userResp) {
    context.response.redirect(`/s/${context.params.slug}/login`);
    return;
  }

  const siteIds = userResp.sites.map(site => site.slug);
  const missingSites: UserSite[] = [];
  for (const site of userResp.sites) {
    if (sites.indexOf(site.slug) === -1) {
      missingSites.push(site);
    }
  }

  if (missingSites.length) {
    const { cookiesToAdd } = await getJwtCookies(context, {
      id: userResp.user.id,
      name: userResp.user.name,
      role: userResp.user.role,
      sites: missingSites,
      twoFactor: jwt.twoFactor,
    });

    for (const cookie of cookiesToAdd) {
      context.cookies.set(cookie.name, cookie.value, cookie.options);
    }

    context.cookies.set('madoc-sites', siteIds.join(','), {
      overwrite: true,
      signed: true,
      httpOnly: false,
    });
  }

  context.redirect(next);
};
