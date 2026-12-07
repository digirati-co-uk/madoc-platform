// /api/madoc/locales/{{lng}}/{{ns}}

import deepmerge from 'deepmerge';
import * as path from 'path';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'fs';
import send from 'koa-send';
import { TRANSLATIONS_PATH } from '../paths';
import { RouteMiddleware } from '../types/route-middleware';
import { cachePromiseSWR } from '../utility/cache-helper';

const LOCALE_CACHE_SECONDS = 60 * 60 * 2;
const LOCALE_CACHE_MS = LOCALE_CACHE_SECONDS * 1000;
const LOCALE_STALE_CACHE_MS = 60 * 60 * 24 * 1000;

export const getLocale: RouteMiddleware<{ lng: string; ns: string }> = async context => {
  if (context.params.lng.match(/\.\./) || (context.params.ns && context.params.ns.match(/\.\./))) {
    context.status = 404;
    return;
  }

  if (context.params.ns === 'capture-models') {
    const locale = await context.state.siteApi.getLocale(context.params.lng, 'capture-models', false, true);
    // An admin can save translations on any worker. Read the shared source on every request.
    context.set('Cache-Control', 'no-store');
    context.response.body = { ...locale.content };
    context.response.status = 200;
    return;
  }

  if (context.params.ns === 'madoc') {
    const { site, siteApi } = context.state;
    const locale = await cachePromiseSWR(
      `site-locale:${site.id}:${context.params.lng}:${context.params.ns}`,
      () => siteApi.getLocale(context.params.lng, context.params.ns, false, true),
      LOCALE_CACHE_MS,
      LOCALE_STALE_CACHE_MS
    );

    context.set('Cache-Control', `public, max-age=${LOCALE_CACHE_SECONDS}, stale-while-revalidate=86400`);
    context.response.body = { ...locale.content };
    context.response.status = 200;

    return;
  }

  const bundle = path.resolve(TRANSLATIONS_PATH, context.params.lng, `${context.params.ns}.json`);

  if (existsSync(bundle)) {
    await send(context, bundle, { root: '/' });
    return;
  }

  context.status = 404;
};

export const saveMissingLocale: RouteMiddleware<{ lng: string; ns: string }> = async context => {
  if (context.params.lng.match(/\.\./) || (context.params.ns && context.params.ns.match(/\.\./))) {
    context.status = 404;
    return;
  }

  if (context.state.jwt && context.state.jwt.scope.indexOf('site.admin') !== -1) {
    // During development we want to add missing translations to the local file to commit.
    if (process.env.NODE_ENV !== 'production') {
      try {
        const bundle = path.resolve(TRANSLATIONS_PATH, context.params.lng, `${context.params.ns}.json`);
        if (existsSync(bundle)) {
          const file = readFileSync(bundle);
          const bundleJson = JSON.parse(file.toString('utf-8'));
          const newBundle = deepmerge(bundleJson, context.requestBody);
          // Each PM2 worker can save at the same time. Writing in place let a shorter write land over a
          // longer one and leave its tail behind (invalid JSON), so write a temporary file and rename it.
          const temporary = `${bundle}.${process.pid}.tmp`;
          writeFileSync(temporary, JSON.stringify(newBundle, Object.keys(newBundle as any).sort(), 2) + '\n');
          renameSync(temporary, bundle);
        }
      } catch (e) {
        console.log(e);
        // fail silently.
      }
    } else {
      // @todo store dynamic translations in a table.
    }
  }

  context.status = 200;
};
