import fs from 'fs';
import { render as renderAdmin } from '../../frontend/admin/server';
import { createBackend } from '../../middleware/i18n/i18next.server';
import { resolveDisplayLocale } from '../../middleware/i18n/resolve-display-locale';
import { RouteMiddleware } from '../../types/route-middleware';
import { NotFound } from '../../utility/errors/not-found';
import { userWithScope } from '../../utility/user-with-scope';
import { renderStaticDocument } from './render-static-document';

export const adminFrontend: RouteMiddleware = async context => {
  const { cachedApi, site } = context.state;
  const redirectToSite = () => {
    context.response.status = 307;
    context.response.redirect(`/s/${context.params.slug}`);
  };

  try {
    userWithScope(context, ['site.admin']);
  } catch (error) {
    if (!(error instanceof NotFound)) throw error;
    redirectToSite();
    return;
  }

  const user = await context.siteManager.getUserFromJwt(site.id, context.state.jwt);
  if (!user) {
    redirectToSite();
    return;
  }

  const systemConfig = context.siteManager.getSystemConfig();
  const siteLocales = await cachedApi(`locales`, 3000, api => api.getSiteLocales());
  const language = resolveDisplayLocale(siteLocales, context.query.lng, context.cookies.get('i18next'));
  const [, i18nInstance] = await createBackend(language, site.id, siteLocales.defaultLanguage || 'en');

  context.staticPage = async token => {
    const renderController = new AbortController();
    context.res.once('close', () => renderController.abort());
    const result = await renderAdmin({
      signal: renderController.signal,
      url: context.req.url || '',
      jwt: token,
      basename: `/s/${context.params.slug}/admin`,
      i18next: i18nInstance,
      site: site,
      siteLocales,
      siteSlug: context.params.slug,
      pluginManager: context.pluginManager,
      plugins: context.pluginManager.listPlugins(site.id),
      user,
      systemConfig: await systemConfig,
    });

    if (result.type === 'redirect') {
      if (result.to) {
        context.response.status = result.status || 307;
        context.response.redirect(result.to);
      } else {
        context.response.status = 404;
      }

      return;
    }

    if (result.notFound) {
      context.response.status = 404;
    }

    if (process.env.NODE_ENV === 'development') {
      const viteProtocol =
        fs.existsSync('/home/node/app/openssl-certs/local-key.pem') &&
        fs.existsSync('/home/node/app/openssl-certs/local-cert.pem')
          ? 'https'
          : 'http';
      const hostname = context.request.hostname;

      const template = `
        <!doctype html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, user-scalable=no, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0">
          <meta http-equiv="X-UA-Compatible" content="ie=edge">
          <!--ssr-head-->
          <link rel="stylesheet" href="${viteProtocol}://${hostname}:3088/src/frontend/admin/index.css" />
          <script type="module">
            import RefreshRuntime from '${viteProtocol}://${hostname}:3088/@react-refresh'
            RefreshRuntime.injectIntoGlobalHook(window)
            window.$RefreshReg$ = () => {}
            window.$RefreshSig$ = () => (type) => type
            window.__vite_plugin_react_preamble_installed__ = true
            window.__HMR_PROTOCOL__ = '${viteProtocol === 'https' ? 'wss' : 'ws'}';
          </script>
          <script type="module" src="${viteProtocol}://${hostname}:3088/src/frontend/admin/client.tsx"></script>
        </head>
        <body>
          <!--ssr-outlet-->
        </body>
        </html>
      `;

      return renderStaticDocument(template, result);
    }

    return renderStaticDocument(context.adminTemplate, result);
  };
};
