import { makeColorAccessible } from '../../../shared/utility/make-color-accessible';

export type AuthPreviewKind = 'login' | 'register';

export interface AuthPreviewInput {
  header: string;
  footer: string;
  accent?: string;
  /** Login only: whether the "Don't have an account?" prompt is shown. */
  registrations: boolean;
}

const DEFAULT_ACCENT = '#4265e9';

/**
 * A stand-in for the site's login and registration forms with the administrator's HTML dropped in where the live site
 * puts it. The theme is not applied, so it is an approximation. Scripts cannot run: the frame is sandboxed and the
 * document carries a content security policy that allows no scripts.
 */
export function buildAuthPreviewDocument(
  kind: AuthPreviewKind,
  input: AuthPreviewInput,
  translate: (text: string) => string = text => text
): string {
  // Translation text is inserted into HTML; custom header/footer HTML is deliberately kept intact.
  const t = (text: string) =>
    translate(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  const accent = input.accent && /^#[0-9a-f]{6}$/i.test(input.accent) ? input.accent : DEFAULT_ACCENT;
  const buttonText = makeColorAccessible(accent);
  const isLogin = kind === 'login';

  const prompt = isLogin
    ? input.registrations
      ? `<div class="prompt"><span>${t("Don't have an account?")}</span><a href="#">${t('Sign up now →')}</a></div>`
      : ''
    : `<div class="prompt"><span>${t('Already have an account?')}</span><a href="#">${t('Login →')}</a></div>`;

  const field = (label: string, type = 'text') =>
    `<div class="field"><label>${label}</label><input type="${type}" disabled /></div>`;

  const fields = isLogin
    ? field(t('Email')) + field(t('Password'), 'password')
    : field(t('Display name')) + field(t('Email'));

  const header = input.header ? `<div class="message">${input.header}</div>` : '';
  const footer = input.footer ? `<div class="message">${input.footer}</div>` : '';
  const actions = isLogin
    ? `<div class="actions"><a href="#">${t('Forgot password?')}</a><button type="button">${t('Login')}</button></div>`
    : `<div class="actions end"><button type="button">${t('Register')}</button></div>`;

  return `<!doctype html>
<html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline'; font-src https: data:;">
<style>
  body { margin: 0; padding: 24px; font: 15px/1.5 system-ui, sans-serif; color: #1e293b; background: #fff; }
  h1 { margin: 0 0 16px; font-size: 26px; }
  a { color: ${accent}; }
  .message { margin-bottom: 16px; }
  .prompt { display: flex; justify-content: space-between; gap: 12px; padding: 10px 12px; margin-bottom: 16px; background: #f1f5f9; border-radius: 4px; }
  .field { margin-bottom: 14px; }
  .field label { display: block; margin-bottom: 4px; font-weight: 600; font-size: 14px; }
  .field input { box-sizing: border-box; width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 4px; background: #fff; }
  .actions { display: flex; align-items: center; justify-content: space-between; }
  .actions.end { justify-content: flex-end; }
  button { padding: 8px 18px; border: 0; border-radius: 4px; background: ${accent}; color: ${buttonText}; font: inherit; font-weight: 600; }
</style></head>
<body>
<h1>${isLogin ? t('Login') : t('Register')}</h1>
${header}
${prompt}
${fields}
${footer}
${actions}
</body></html>`;
}
