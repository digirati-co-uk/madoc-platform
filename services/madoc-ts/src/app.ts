import { promises } from 'fs';
import * as path from 'path';
import Koa from 'koa';
import json from 'koa-json';
import logger from 'koa-logger';
import Ajv from 'ajv';
import { strategies } from './auth';
import { bounceQueue } from './cron/bounce-queue';
import { checkExpiredManifests } from './cron/check-expired-manifests';
import { cleanProjectExportStaging } from './cron/clean-project-export-staging';
import './frontend/shared/plugins/globals';
import { CompletionsExtension } from './extensions/completions/extension';
import { createPluginManager } from './middleware/create-plugin-manager';
import { disposeApis } from './middleware/dispose-apis';
import { errorHandler } from './middleware/error-handler';
import { createKoaInternalRequestRunner, setInternalRequestRunner } from './gateway/internal-request';
import { internalSubrequestContext } from './middleware/internal-subrequest-context';
import { HTML_ACCOUNT_PATH, HTML_ADMIN_PATH, HTML_SITE_PATH, SCHEMAS_PATH } from './paths';
import { EnvConfig } from './types/env-config';
import { createAwaiter } from './utility/awaiter';
import { castBool } from './utility/cast-bool';
import { CronJobs } from './utility/cron-jobs';
import { Mailer } from './utility/mailer';
import { createPostgresPool } from './database/create-postgres-pool';
import { postgresConnection } from './middleware/postgres-connection';
import { migrate } from './migrate';
import { staticPage } from './middleware/static-page';
import { siteManager } from './middleware/site-api';
import { setJwt } from './middleware/set-jwt';
import { generateKeys } from './utility/generate-keys';
import { router } from './router';
import { createBackend } from './middleware/i18n/i18next.server';
import { ExternalConfig } from './types/external-config';
import './types/application-context';
import k2c from 'koa2-connect';
import cookieParser from 'cookie-parser';
import schedule from 'node-schedule';
import passport from 'koa-passport';
import { WebhookServerExtension } from './webhooks/webhook-server-extension';
import { slowRequests } from './middleware/slow-requests';
import { startSlowRequestReporting } from './utility/cluster-slow-requests';
import { closeSystemRedis } from './utility/system-redis';
import { requestDebugResponse, requestDebugSetup, withRequestDebugTiming } from './middleware/request-debug';

const { readFile, readdir } = promises;

export async function createApp(config: ExternalConfig, env: EnvConfig) {
  const app = new Koa();
  setInternalRequestRunner(createKoaInternalRequestRunner(app));
  const pool = createPostgresPool(env.postgres);
  const i18nextPromise = createBackend();
  const { awaitProperty, awaiter } = createAwaiter();

  if (process.env.NODE_APP_INSTANCE === '0') {
    if (process.env.NODE_ENV === 'production' || castBool(process.env.MIGRATE, false)) {
      await migrate();
    }
  }

  // Generate cookie keys.
  app.keys = generateKeys();

  app.context.externalConfig = config;
  app.context.routes = router;
  app.context.cron = new CronJobs();
  app.context.completions = new CompletionsExtension();
  app.context.webhookExtension = new WebhookServerExtension();

  awaitProperty(createPluginManager(pool), manager => {
    app.context.pluginManager = manager;
  });

  app.context.mailer = new Mailer(env.smtp || {});

  // Set i18next
  awaitProperty(
    i18nextPromise.then(async ([, i18next]) => await i18next),
    i18next => {
      app.context.i18next = i18next;
    }
  );

  awaitProperty(app.context.mailer.verify(), () => {
    if (!app.context.mailer.enabled) {
      console.log('WARNING: SMTP has not been configured');
    }
  });

  if (process.env.NODE_ENV !== 'development') {
    awaitProperty(readFile(HTML_SITE_PATH), html => {
      app.context.siteTemplate = html.toString('utf-8');
    });

    awaitProperty(readFile(HTML_ADMIN_PATH), html => {
      app.context.adminTemplate = html.toString('utf-8');
    });

    awaitProperty(readFile(HTML_ACCOUNT_PATH), html => {
      app.context.accountTemplate = html.toString('utf-8');
    });
  }

  // Validator.
  app.context.ajv = new Ajv();

  for (const file of await readdir(SCHEMAS_PATH)) {
    if (!file.startsWith('.')) {
      awaitProperty(
        (async () => {
          const pathToFile = path.resolve(SCHEMAS_PATH, file);
          const data = await readFile(pathToFile);
          return JSON.parse(data.toString('utf-8'));
        })(),
        (schema: any) => {
          const name = path.basename(file, '.json');
          app.context.ajv.addSchema(schema, name);
        }
      );
    }
  }

  app.use(requestDebugSetup);
  app.use(withRequestDebugTiming('cookie-parser', k2c(cookieParser(app.keys))));
  app.use(withRequestDebugTiming('postgres-connection', postgresConnection(pool, config.pooledDatabase, env)));
  app.use(withRequestDebugTiming('internal-subrequest-context', internalSubrequestContext));
  app.use(withRequestDebugTiming('koa-json', json({ pretty: process.env.NODE_ENV !== 'production' })));
  app.use(requestDebugResponse);
  app.use(withRequestDebugTiming('koa-logger', logger()));
  // Disabled for now, causing issues logging in.
  // app.use(conditional());

  let enabled = false;
  for (const strategy of strategies) {
    if (strategy.isAvailable()) {
      enabled = true;
      strategy.register();
    }
  }

  if (enabled) {
    passport.serializeUser(function (user: any, done) {
      done(null, user);
    });

    passport.deserializeUser(function (user: any, done) {
      done(null, user);
    });

    app.use(withRequestDebugTiming('passport-initialize', passport.initialize()));
  }

  if (!env.flags.disable_slow_request_tracking) {
    app.use(withRequestDebugTiming('slow-requests', slowRequests));
  }
  app.use(withRequestDebugTiming('error-handler', errorHandler));
  app.use(withRequestDebugTiming('static-page', staticPage));
  app.use(withRequestDebugTiming('set-jwt', setJwt));
  app.use(withRequestDebugTiming('site-api', siteManager));
  app.use(withRequestDebugTiming('dispose-apis', disposeApis));
  app
    .use(withRequestDebugTiming('router-routes', router.routes()))
    .use(withRequestDebugTiming('router-allowed-methods', router.allowedMethods()));

  // Cron jobs.
  if (process.env.NODE_APP_INSTANCE === '0' && process.env.NODE_ENV !== 'test') {
    (app.context.cron as CronJobs).addJob(
      'check-expired-manifests',
      'Check expired manifests',
      schedule.scheduleJob('*/15 * * * *', async function (fireDate) {
        await pool.connect(async connection => {
          await checkExpiredManifests({ ...app.context, connection } as any, fireDate);
        });
      })
    );

    (app.context.cron as CronJobs).addJob(
      'clean-project-export-staging',
      'Remove expired project export working files',
      schedule.scheduleJob('20 3 * * *', async function () {
        try {
          await cleanProjectExportStaging(pool);
        } catch (error) {
          console.error('Could not clean expired project export staging', error);
        }
      })
    );

    (app.context.cron as CronJobs).addJob(
      'restart-queue',
      'Restart queue 3am once a day',
      schedule.scheduleJob('0 3 * * *', async function () {
        await bounceQueue();
      })
    );
  }

  let jobsFinished: Promise<void> | undefined;
  const stopSlowRequests =
    !env.flags.disable_slow_request_tracking && process.env.NODE_ENV !== 'test'
      ? startSlowRequestReporting()
      : () => {};
  app.context.stopJobs = () => {
    stopSlowRequests();
    jobsFinished = schedule.gracefulShutdown();
  };
  app.context.closeResources = async () => {
    await jobsFinished;
    await closeSystemRedis();
    await pool.end();
  };

  await awaiter();

  return app;
}
