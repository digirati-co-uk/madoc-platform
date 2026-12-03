import QRCode from 'qrcode';
import React from 'react';
import { ErrorMessage } from '../../frontend/shared/callouts/ErrorMessage';
import { Input, InputContainer, InputLabel } from '../../frontend/shared/form/Input';
import { LoginActions } from '../../frontend/shared/layout/LoginContainer';
import { Button } from '../../frontend/shared/navigation/Button';
import {
  changeTwoFactorPolicy,
  confirmFactorSetup,
  createFactorChallenge,
  factorStatus,
  getFactorChallenge,
  removeFactor,
  verifyLoginFactor,
} from '../../repository/two-factor-repository';
import type { RouteMiddleware, ServerContext } from '../../types/route-middleware';
import { TWO_FACTOR_POLICY_SECTION_ID } from '../../types/two-factor';
import { NotFound } from '../../utility/errors/not-found';
import { authenticator, openFactor, twoFactorConfigured } from '../../utility/two-factor-crypto';
import {
  challengeCookie,
  newTwoFactorSession,
  safeAccountRedirect,
  secondsNow,
  securityPath,
  TWO_FACTOR_RECENT_SECONDS,
} from '../../utility/two-factor-session';
import { ClipboardCopy, renderTwoFactorPage } from '../frontend/two-factor-view';

interface SecurityForm {
  action?: string;
  code?: string;
}

type SecurityContext = ServerContext<{ slug: string }, SecurityForm>;
type SecurityHandler = RouteMiddleware<{ slug: string }, SecurityForm>;

function assertSameOrigin(context: SecurityContext) {
  if (context.method !== 'POST') return;
  const origin = context.get('origin');
  const fetchSite = context.get('sec-fetch-site');
  const originHost = URL.canParse(origin) ? new URL(origin).host : undefined;
  const configuredOrigin =
    process.env.GATEWAY_HOST && URL.canParse(process.env.GATEWAY_HOST)
      ? new URL(process.env.GATEWAY_HOST).origin
      : undefined;
  if (
    !originHost ||
    (originHost !== context.host && origin !== configuredOrigin) ||
    (fetchSite && fetchSite !== 'same-origin')
  )
    throw new NotFound();
}

function readCode(context: SecurityContext) {
  const value = context.requestBody?.code;
  return typeof value === 'string' && value.length <= 64 ? value.trim() : '';
}

interface CodeFieldProps {
  label: string;
  numeric?: boolean;
  error?: string;
  autoFocus?: boolean;
}

function CodeField({ label, numeric, error, autoFocus }: CodeFieldProps) {
  return (
    <InputContainer fluid $error={Boolean(error)}>
      <InputLabel htmlFor="code">{label}</InputLabel>
      <Input
        id="code"
        name="code"
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        inputMode={numeric ? 'numeric' : undefined}
        pattern={numeric ? '[0-9]{6}' : undefined}
        maxLength={numeric ? 6 : 64}
        autoFocus={autoFocus}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? 'code-error' : undefined}
      />
      {error ? (
        <ErrorMessage id="code-error" role="alert" $small>
          {error}
        </ErrorMessage>
      ) : null}
    </InputContainer>
  );
}

function logoutLink(slug: string, destination: string) {
  return `/s/${encodeURIComponent(slug)}/logout?redirect=${encodeURIComponent(destination)}`;
}

async function account(context: SecurityContext) {
  const { slug } = context.params;
  const jwt = context.state.jwt;
  if (!jwt?.user.id || jwt.user.service) {
    context.redirect(`/s/${encodeURIComponent(slug)}/login?redirect=${encodeURIComponent(securityPath(slug))}`);
    return;
  }
  const site = await context.siteManager.getSiteBySlug(slug);
  if (site.id !== jwt.site.id) throw new NotFound();
  const status = await factorStatus(context.connection, jwt.user.id);
  if (!status || !(status.eligible || status.generation || jwt.twoFactor?.restricted)) throw new NotFound();
  return { site, status, jwt, userId: jwt.user.id };
}

export const twoFactorChallengePage: SecurityHandler = async context => {
  context.set('Cache-Control', 'no-store');
  assertSameOrigin(context);
  const { slug } = context.params;
  const path = securityPath(slug);
  const signIn = `/s/${encodeURIComponent(slug)}/login`;
  const credential = challengeCookie(context, slug, 'login');
  const challenge = credential && (await getFactorChallenge(context.connection, credential, slug, 'login'));

  if (!challenge) {
    await renderTwoFactorPage(context, {
      site: await context.siteManager.getSiteBySlug(slug),
      title: 'Sign in again',
      content: (
        <>
          <p>This verification request has expired.</p>
          <a href={signIn}>Return to sign-in</a>
        </>
      ),
    });
    return;
  }

  if (context.method === 'POST' && credential) {
    const result = await verifyLoginFactor(context.connection, credential, slug, readCode(context));
    if (result) {
      const current = await context.siteManager.getUserAndSites(result.userId);
      if (!current || !current.sites.some(site => site.slug === slug)) throw new NotFound();
      const { user, sites } = current;
      context.state.jwt = undefined;
      context.state.authenticatedUser = {
        id: user.id,
        name: user.name,
        role: user.role,
        sites,
        twoFactor: {
          ...newTwoFactorSession(context, result.version, result.generation),
          restricted: !result.version,
        },
      };
      challengeCookie(context, slug, 'login', '');
      context.redirect(result.version ? safeAccountRedirect(result.redirect, `/s/${slug}`) : path);
      return;
    }
  }

  await renderTwoFactorPage(context, {
    site: await context.siteManager.getSiteBySlug(slug),
    title: 'Verify your sign-in',
    content: (
      <>
        <p>Enter the current code from your authenticator app or a saved recovery code.</p>
        <form method="post" action={`${path}/challenge`}>
          <CodeField
            label="Authenticator or recovery code"
            autoFocus
            error={
              context.method === 'POST'
                ? 'That code could not be accepted. Wait for a new code or try a recovery code.'
                : undefined
            }
          />
          <LoginActions className="security-actions">
            <a href={signIn}>Back to sign-in</a>
            <Button type="submit" $primary>
              Verify
            </Button>
          </LoginActions>
        </form>
      </>
    ),
  });
};

export const twoFactorSecurityPage: SecurityHandler = async context => {
  context.set('Cache-Control', 'no-store');
  assertSameOrigin(context);
  const current = await account(context);
  if (!current) return;
  const { userId, site, jwt, status } = current;
  const { slug } = context.params;
  const path = securityPath(slug);
  const sitePath = `/s/${encodeURIComponent(slug)}`;
  const recent = jwt.twoFactor && secondsNow() - jwt.twoFactor.authenticatedAt <= TWO_FACTOR_RECENT_SECONDS;
  const recentlyVerified =
    jwt.twoFactor?.verifiedAt !== undefined &&
    secondsNow() - jwt.twoFactor.verifiedAt <= TWO_FACTOR_RECENT_SECONDS &&
    !!status.version &&
    jwt.twoFactor.factorVersion === status.version;
  const policyPath = `${path}#${TWO_FACTOR_POLICY_SECTION_ID}`;
  const signIn = logoutLink(slug, `${sitePath}/login?redirect=${encodeURIComponent(path)}`);
  const signInForPolicy = logoutLink(slug, `${sitePath}/login?redirect=${encodeURIComponent(policyPath)}`);
  const nav = (
    <nav>{jwt.twoFactor?.restricted ? <a href={signIn}>Sign in again</a> : <a href={sitePath}>Return to site</a>}</nav>
  );
  const configured = twoFactorConfigured();
  const policy = status.global_admin ? (
    <section id={TWO_FACTOR_POLICY_SECTION_ID} aria-labelledby="installation-policy-heading">
      <h2 id="installation-policy-heading">Installation policy</h2>
      <p>Two-factor authentication is {status.required ? 'required' : 'optional'} for site admins and global admins.</p>
      {configured && !status.version ? <p>Set up an authenticator to change this policy.</p> : null}
      {configured &&
        status.version &&
        (recentlyVerified && jwt.scope.includes('site.admin') ? (
          <form method="post" action={path}>
            <Button type="submit" name="action" value={status.required ? 'disable' : 'enable'}>
              {status.required ? 'Make 2FA optional' : 'Require 2FA for admins'}
            </Button>
          </form>
        ) : (
          <p>
            <a href={signInForPolicy}>Sign in again to change the policy</a>.
          </p>
        ))}
    </section>
  ) : null;

  if (!configured) {
    await renderTwoFactorPage(context, {
      site,
      title: 'Two-factor authentication',
      content: (
        <>
          <p>Authenticator setup is unavailable. Contact your Madoc administrator.</p>
          {policy}
          {nav}
        </>
      ),
    });
    return;
  }

  const action = context.requestBody?.action;
  if (context.method === 'POST' && !['start', 'confirm', 'enable', 'disable', 'remove'].includes(action || '')) {
    throw new NotFound();
  }

  let message: string | undefined;
  if (context.method === 'POST' && (action === 'enable' || action === 'disable')) {
    if (!status.global_admin || !status.version || !recentlyVerified || !jwt.scope.includes('site.admin')) {
      throw new NotFound();
    }
    if (!(await changeTwoFactorPolicy(context.connection, userId, status.version, action === 'enable')))
      throw new NotFound();
    context.redirect(policyPath);
    return;
  }

  if (context.method === 'POST' && action === 'remove') {
    if (!status.version || jwt.twoFactor?.factorVersion !== status.version || (status.eligible && status.required)) {
      throw new NotFound();
    }
    const generation = await removeFactor(context.connection, userId, status.version, readCode(context));
    if (generation) {
      const fresh = await context.siteManager.getUserAndSites(userId);
      if (!fresh) throw new NotFound();
      context.state.jwt = undefined;
      context.state.authenticatedUser = {
        id: fresh.user.id,
        name: fresh.user.name,
        role: fresh.user.role,
        sites: fresh.sites,
        twoFactor: newTwoFactorSession(context, undefined, generation),
      };
      context.redirect(path);
      return;
    }
    message = 'That code could not be accepted. Wait for a new code and try again.';
  }

  if (status.version) {
    const removal =
      status.eligible && status.required ? null : (
        <section aria-labelledby="remove-authenticator-heading">
          <h2 id="remove-authenticator-heading">Remove your authenticator</h2>
          {jwt.twoFactor?.factorVersion === status.version ? (
            <form method="post" action={path}>
              <CodeField label="Current authenticator code" numeric error={message} />
              <Button type="submit" name="action" value="remove">
                Remove authenticator
              </Button>
            </form>
          ) : (
            <p>
              <a href={signIn}>Sign in again to remove your authenticator</a>.
            </p>
          )}
        </section>
      );
    await renderTwoFactorPage(context, {
      site,
      title: 'Two-factor authentication',
      content: (
        <>
          <p>Your authenticator is set up.</p>
          {policy}
          {removal}
          {nav}
        </>
      ),
    });
    return;
  }

  const warning = (
    <p>
      {jwt.twoFactor?.restricted
        ? 'Your admin access is paused. Set up an authenticator to restore it.'
        : 'Use an authenticator app to protect your account.'}
    </p>
  );
  if (!recent) {
    await renderTwoFactorPage(context, {
      site,
      title: 'Set up two-factor authentication',
      content: (
        <>
          {warning}
          <p>
            <a href={signIn}>Sign in again to continue</a>.
          </p>
          {policy}
        </>
      ),
    });
    return;
  }

  let credential = challengeCookie(context, slug, 'setup');
  if (context.method === 'POST' && action === 'start') {
    const created = await createFactorChallenge(context.connection, userId, slug, 'setup');
    credential = created.credential;
    challengeCookie(context, slug, 'setup', credential);
  } else if (context.method === 'POST' && action === 'confirm') {
    const setup =
      credential && (await confirmFactorSetup(context.connection, userId, slug, credential, readCode(context)));
    if (setup) {
      const fresh = await context.siteManager.getUserAndSites(userId);
      if (!fresh) throw new NotFound();
      context.state.jwt = undefined;
      context.state.authenticatedUser = {
        id: fresh.user.id,
        role: fresh.user.role,
        name: fresh.user.name,
        sites: fresh.sites,
        twoFactor: newTwoFactorSession(context, setup.version),
      };
      challengeCookie(context, slug, 'setup', '');
      await renderTwoFactorPage(context, {
        site,
        title: 'Save your recovery codes',
        enableClipboard: true,
        content: (
          <>
            <p>Store these in a secure place. A code gives you a way back into Madoc if you lose your authenticator.</p>
            <pre className="security-recovery-codes">
              <code id="recovery-codes">{setup.recoveryCodes.join('\n')}</code>
            </pre>
            <ClipboardCopy sourceId="recovery-codes" successMessage="Recovery codes copied.">
              Copy recovery codes
            </ClipboardCopy>
            <nav>
              <a href={path}>Continue to security settings</a>
            </nav>
          </>
        ),
      });
      return;
    }
    message = 'That code could not be accepted. Wait for a new code or restart setup.';
  }

  const challenge = credential && (await getFactorChallenge(context.connection, credential, slug, 'setup'));
  if (challenge && challenge.user_id === userId && challenge.secret) {
    const secret = openFactor(challenge.secret, userId);
    const qr = await QRCode.toDataURL(authenticator(secret, jwt.user.name, site.title).toString(), { width: 224 });
    await renderTwoFactorPage(context, {
      site,
      title: 'Set up two-factor authentication',
      enableClipboard: true,
      content: (
        <>
          {warning}
          <p>Scan the QR code in your authenticator app or add the setup key manually.</p>
          <img className="security-qr" width={224} height={224} alt="Scan in your authenticator app" src={qr} />
          <InputContainer fluid>
            <InputLabel htmlFor="setup-key">Manual setup key</InputLabel>
            <Input id="setup-key" type="text" readOnly value={secret} />
            <ClipboardCopy sourceId="setup-key" successMessage="Setup key copied.">
              Copy setup key
            </ClipboardCopy>
          </InputContainer>
          <form id="confirm-setup" method="post" action={path}>
            <CodeField label="Authenticator code" numeric autoFocus error={message} />
          </form>
          <form id="restart-setup" method="post" action={path} />
          <LoginActions className="security-actions">
            <Button type="submit" form="restart-setup" name="action" value="start">
              Restart setup
            </Button>
            <Button $primary type="submit" form="confirm-setup" name="action" value="confirm">
              Verify and save
            </Button>
          </LoginActions>
          {policy}
          {nav}
        </>
      ),
    });
    return;
  }

  await renderTwoFactorPage(context, {
    site,
    title: 'Set up two-factor authentication',
    content: (
      <>
        {warning}
        {message ? (
          <ErrorMessage role="alert" $small>
            {message}
          </ErrorMessage>
        ) : null}
        <form method="post" action={path}>
          <Button $primary type="submit" name="action" value="start">
            Set up authenticator
          </Button>
        </form>
        {policy}
        {nav}
      </>
    ),
  });
};
