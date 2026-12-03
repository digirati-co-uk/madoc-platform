import { beginTwoFactorSignIn, safeAccountRedirect } from '../../utility/two-factor-session';
import { siteState } from '../../middleware/site-state';
import { RouteMiddleware } from '../../types/route-middleware';
import { accountFrontend } from '../frontend/account-frontend';
import { siteFrontend } from '../frontend/site-frontend';
import { getFirstQueryValue, isAccountRequestPath, SITE_PATH_PREFIX } from './account-route-helper';

export const loginPage: RouteMiddleware<{ slug: string }, { email: string; password: string }> = async (
  context,
  next
) => {
  const accountRequest = isAccountRequestPath(context.path);
  const renderAuthPage = async () => {
    if (accountRequest) {
      await accountFrontend(context, next);
      return;
    }

    await siteState(context, async () => {
      await siteFrontend(context, next);
    });
  };

  const redirectTarget = safeAccountRedirect(
    getFirstQueryValue(context.query.redirect),
    `${SITE_PATH_PREFIX}/${context.params.slug}`
  );

  const jwt = context.state.jwt;
  if (jwt) {
    const user = await context.siteManager.getUserFromJwt(jwt.site.id, jwt);
    if (user) {
      context.response.redirect(redirectTarget);
      return;
    }

    // A signed cookie can outlive the user it identifies, for example after restoring a database.
    context.state.jwt = undefined;
    context.cookies.set(`${context.externalConfig.cookieName || 'madoc'}/${context.params.slug}`, '', {
      path: `${SITE_PATH_PREFIX}/${context.params.slug}`,
      signed: true,
      expires: new Date(0),
      overwrite: true,
    });
  }

  if (context.request.method === 'POST') {
    const { email, password } = context.requestBody || {};
    try {
      const resp = await context.siteManager.verifyLogin(email, password);
      if (resp) {
        const { user, sites } = resp;
        await beginTwoFactorSignIn(
          context,
          { role: user.role, name: user.name, id: user.id, sites },
          context.params.slug,
          redirectTarget
        );
        return;
      } else {
        context.reactFormResponse = { loginError: true, email };
      }
    } catch (err) {
      console.log(err);
      context.reactFormResponse = { loginError: true, email };
    }
  }

  context.reactFormResponse = context.reactFormResponse || {};
  if (context.query.success) {
    context.reactFormResponse.success = true;
  }

  await renderAuthPage();
};
