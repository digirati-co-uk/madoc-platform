import QRCode from 'qrcode';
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
import { NotFound } from '../../utility/errors/not-found';
import { authenticator, openFactor, randomCredential, twoFactorConfigured } from '../../utility/two-factor-crypto';
import {
  challengeCookie,
  newTwoFactorSession,
  safeAccountRedirect,
  secondsNow,
  securityPath,
  TWO_FACTOR_RECENT_SECONDS,
} from '../../utility/two-factor-session';

interface SecurityForm {
  action?: string;
  code?: string;
}

type SecurityContext = ServerContext<{ slug: string }, SecurityForm>;
type SecurityHandler = RouteMiddleware<{ slug: string }, SecurityForm>;

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    character =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character] || ''
  );
}

function renderPage(context: SecurityContext, title: string, content: string) {
  const nonce = randomCredential();
  context.set('Cache-Control', 'no-store');
  context.set('Referrer-Policy', 'no-referrer');
  context.set(
    'Content-Security-Policy',
    `default-src 'none'; img-src data:; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`
  );
  context.type = 'html';
  context.body = `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · Madoc</title>
    <style nonce="${nonce}">
      body { margin: 0; color: #17233c; background: #f4f6fa; font: 1rem/1.55 system-ui, sans-serif; }
      main { max-width: 35rem; margin: 4rem auto; padding: clamp(1rem, 5vw, 2.75rem); background: white; border: 1px solid #d7deeb; border-radius: .75rem; }
      h1 { line-height: 1.2; margin: 0 0 1rem; } h2 { font-size: 1.25rem; } label, input { display: block; }
      label { font-weight: 600; } input, button { font: inherit; padding: .55rem .75rem; border-radius: .25rem; margin: .35rem 0 .85rem; }
      input { width: min(100%, 25rem); box-sizing: border-box; border: 1px solid #8a9ab0; } button { background: #153d82; color: white; border: 1px solid #153d82; cursor: pointer; }
      a { color: #153d82; } [role="alert"] { padding: .75rem; background: #ffe9e7; color: #821b13; }
      img { max-width: 100%; } code { overflow-wrap: anywhere; } nav { margin-top: 1.25rem; }
      @media (max-width: 40rem) { main { margin: 1rem; } }
    </style></head><body><main><h1>${title}</h1>${content}</main>
    <script nonce="${nonce}">
      const button = document.querySelector('[data-copy-key]');
      if (button) button.addEventListener('click', async () => {
        const key = document.getElementById('setup-key');
        key.select();
        try {
          await navigator.clipboard.writeText(key.value);
          document.getElementById('copy-status').textContent = 'Setup key copied.';
        } catch {
          document.getElementById('copy-status').textContent = 'Use your device’s copy command to copy the selected key.';
        }
      });
    </script></body></html>`;
}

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

function alert(message?: string) {
  return message ? `<p role="alert">${escapeHtml(message)}</p>` : '';
}

function codeField(label: string, numeric: boolean) {
  return `<label for="code">${label}</label>
    <input id="code" name="code" autocomplete="one-time-code" ${numeric ? 'inputmode="numeric" pattern="[0-9]{6}"' : ''} maxlength="${numeric ? 6 : 64}" autofocus required>`;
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
  const credential = challengeCookie(context, slug, 'login');
  const challenge = credential && (await getFactorChallenge(context.connection, credential, slug, 'login'));

  if (!challenge) {
    renderPage(
      context,
      'Sign in again',
      `<p>This verification request has expired.</p><p><a href="/s/${encodeURIComponent(slug)}/login">Return to sign-in</a></p>`
    );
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

  renderPage(
    context,
    'Verify your sign-in',
    `<p>Enter the current code from your authenticator app or a saved recovery code.</p>
    ${alert(context.method === 'POST' ? 'That code could not be accepted. Wait for a new code or try a recovery code.' : undefined)}
    <form method="post" action="${path}/challenge">${codeField('Authenticator or recovery code', false)}
      <button type="submit">Verify</button>
    </form>
    <nav><a href="/s/${encodeURIComponent(slug)}/login">Back to sign-in</a></nav>`
  );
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
  const signIn = logoutLink(slug, `${sitePath}/login?redirect=${encodeURIComponent(path)}`);
  const nav = `<nav><a href="${jwt.twoFactor?.restricted ? escapeHtml(signIn) : sitePath}">${jwt.twoFactor?.restricted ? 'Sign in again' : 'Return to site'}</a></nav>`;

  if (!twoFactorConfigured()) {
    renderPage(
      context,
      'Two-factor authentication',
      `<p>Authenticator setup is unavailable. Contact your Madoc administrator.</p>${nav}`
    );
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
    context.redirect(path);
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
    const policy = status.global_admin
      ? `<h2>Installation policy</h2>
      <p>${status.required ? 'Two-factor authentication is required for admins and global admins.' : 'Two-factor authentication is optional for admins and global admins.'}</p>
      ${
        recentlyVerified && jwt.scope.includes('site.admin')
          ? `<form method="post" action="${path}">
        <button name="action" value="${status.required ? 'disable' : 'enable'}">${status.required ? 'Make 2FA optional' : 'Require 2FA for admins'}</button>
      </form>`
          : `<p><a href="${escapeHtml(signIn)}">Sign in again to change the policy</a>.</p>`
      }`
      : '';
    const removal =
      status.eligible && status.required
        ? ''
        : `<h2>Remove your authenticator</h2>
      ${
        jwt.twoFactor?.factorVersion === status.version
          ? `<form method="post" action="${path}">
        ${codeField('Current authenticator code', true)}<button name="action" value="remove">Remove authenticator</button>
      </form>`
          : `<p><a href="${escapeHtml(signIn)}">Sign in again to remove your authenticator</a>.</p>`
      }`;
    renderPage(
      context,
      'Two-factor authentication',
      `<p>Your authenticator is set up.</p>${alert(message)}${policy}${removal}${nav}`
    );
    return;
  }

  const warning = jwt.twoFactor?.restricted
    ? '<p>Your admin access is paused. Set up an authenticator to restore it.</p>'
    : '<p>Use an authenticator app to protect your account.</p>';
  if (!recent) {
    renderPage(
      context,
      'Set up two-factor authentication',
      `${warning}<p><a href="${escapeHtml(signIn)}">Sign in again to continue</a>.</p>`
    );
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
      renderPage(
        context,
        'Save your recovery codes',
        `<p>Store these in a secure place. A code gives you a way back into Madoc if you lose your authenticator.</p>
        <ul>${setup.recoveryCodes.map(code => `<li><code>${escapeHtml(code)}</code></li>`).join('')}</ul>
        <p><a href="${path}">Continue to security settings</a></p>`
      );
      return;
    }
    message = 'That code could not be accepted. Wait for a new code or restart setup.';
  }

  const challenge = credential && (await getFactorChallenge(context.connection, credential, slug, 'setup'));
  if (challenge && challenge.user_id === userId && challenge.secret) {
    const secret = openFactor(challenge.secret, userId);
    const qr = await QRCode.toDataURL(authenticator(secret, jwt.user.name, site.title).toString(), { width: 224 });
    renderPage(
      context,
      'Set up two-factor authentication',
      `${warning}${alert(message)}
      <p>Scan the QR code in your authenticator app or add the setup key manually.</p>
      <img width="224" height="224" alt="Scan in your authenticator app" src="${qr}">
      <label for="setup-key">Manual setup key</label>
      <input id="setup-key" type="text" readonly value="${escapeHtml(secret)}">
      <button type="button" data-copy-key>Copy setup key</button><span id="copy-status" role="status"></span>
      <form method="post" action="${path}">${codeField('Authenticator code', true)}
        <button name="action" value="confirm">Verify and save</button>
      </form>
      <form method="post" action="${path}"><button name="action" value="start">Restart setup</button></form>${nav}`
    );
    return;
  }
  renderPage(
    context,
    'Set up two-factor authentication',
    `${warning}${alert(message)}
    <form method="post" action="${path}"><button name="action" value="start">Set up authenticator</button></form>${nav}`
  );
};
