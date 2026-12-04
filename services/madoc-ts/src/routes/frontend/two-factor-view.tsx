import React, { type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server.node';
import { ServerStyleSheet, ThemeProvider } from 'styled-components';
import type { Site } from '../../extensions/site-manager/types';
import { LoginContainer } from '../../frontend/shared/layout/LoginContainer';
import { SiteContainer, SiteContainerBackground } from '../../frontend/shared/layout/SiteContainer';
import { SiteHeader, SiteHeaderBackground, SiteTitle } from '../../frontend/shared/layout/SiteHeader';
import { SmallButton } from '../../frontend/shared/navigation/Button';
import { GlobalStyles } from '../../frontend/shared/typography/GlobalStyles';
import { Heading1 } from '../../frontend/shared/typography/Heading1';
import { accentCssVariables } from '../../frontend/shared/utility/make-color-accessible';
import { defaultTheme } from '../../frontend/themes/default-theme';
import type { ServerContext } from '../../types/route-middleware';
import { randomCredential } from '../../utility/two-factor-crypto';

const pageStyles = `
  .security-document { display: flex; flex: 1; flex-direction: column; }
  .security-site-bar { display: flex; gap: 1em; flex-wrap: wrap; align-items: center; padding: 0.5rem 18px; min-height: 36px; background: #333; color: #ccc; }
  .security-site-bar a { color: #fff; text-decoration: none; }
  .security-site-title { display: block; padding: 0.65em 0; font-size: 2em; font-weight: 600; }
  .security-document .madoc-heading-1 { margin: 0.5em 0 1em; line-height: 1.2; font-size: 2em; font-weight: 600; }
  .security-document p { margin: 0 0 1em; line-height: 1.5; }
  .security-document section { margin-top: 1.5em; padding-top: 1em; border-top: 1px solid #d9dde6; }
  .security-document h2 { margin: 0 0 0.6em; font-size: 1.2em; }
  .security-actions { gap: 0.5em 1em; flex-wrap: wrap; justify-content: space-between; }
  .security-document nav { margin-top: 1.25em; }
  .security-copy-action { min-height: 1.4em; margin-top: 0.6em; }
  .security-copy-action [role=status] { display: inline-block; margin: 0.4em 0; font-size: 0.85em; }
  .security-copy-action [hidden] { display: none; }
  .security-qr { display: block; margin: 0 auto 1em; max-width: 100%; height: auto; }
  .security-recovery-codes {
    margin: 0;
    padding: 0.65em 0.85em;
    border: 1px solid #d9dde6;
    border-radius: 3px;
    background: #f5f7fb;
    font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .security-recovery-codes code { font: inherit; }
  .security-document :focus-visible { outline: 2px solid var(--madoc-accent-link); outline-offset: 2px; }
`;

const clipboardScript = `
  const button = document.querySelector('[data-copy-source]');
  const source = document.getElementById(button.dataset.copySource);
  const status = document.getElementById('copy-status');
  const isInput = source instanceof HTMLInputElement;
  button.hidden = false;

  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(isInput ? source.value : source.textContent);
      status.textContent = button.dataset.copySuccess;
    } catch {
      if (isInput) {
        source.select();
      } else {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(source);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent = 'Use your device’s copy command to copy the selected text.';
    }
  });
`;

interface ClipboardCopyProps {
  sourceId: string;
  successMessage: string;
  children: string;
}

export function ClipboardCopy({ sourceId, successMessage, children }: ClipboardCopyProps) {
  return (
    <div className="security-copy-action">
      <SmallButton type="button" hidden data-copy-source={sourceId} data-copy-success={successMessage}>
        {children}
      </SmallButton>
      <span id="copy-status" role="status" />
    </div>
  );
}

interface TwoFactorView {
  site: Site;
  title: string;
  content: ReactNode;
  enableClipboard?: boolean;
}

export async function renderTwoFactorPage(
  context: ServerContext,
  { site, title, content, enableClipboard }: TwoFactorView
) {
  const nonce = randomCredential();
  const sitePath = `/s/${encodeURIComponent(site.slug)}`;
  const system = site.is_public ? await context.siteManager.getSystemConfig() : undefined;
  const sheet = new ServerStyleSheet();

  try {
    // Only this static shell is rendered. Site blocks, analytics and hydration can access the DOM,
    // so the security forms deliberately use the shared components without loading the application.
    const body = renderToStaticMarkup(
      sheet.collectStyles(
        <ThemeProvider theme={defaultTheme}>
          <GlobalStyles />
          <div className="security-document">
            {system ? (
              <header>
                <div className="security-site-bar">
                  <span>{system.installationTitle}</span>
                  <a href={sitePath}>{site.title}</a>
                </div>
                <SiteHeaderBackground>
                  <SiteHeader>
                    <SiteTitle className="security-site-title" href={sitePath}>
                      {site.title}
                    </SiteTitle>
                  </SiteHeader>
                </SiteHeaderBackground>
              </header>
            ) : null}
            <SiteContainerBackground>
              <SiteContainer>
                <LoginContainer>
                  <Heading1 $margin>{title}</Heading1>
                  {content}
                </LoginContainer>
              </SiteContainer>
            </SiteContainerBackground>
          </div>
        </ThemeProvider>
      )
    );
    const head = renderToStaticMarkup(
      <>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${site.title} - ${title}`}</title>
        {sheet.getStyleElement().map(element => React.cloneElement(element, { nonce }))}
        <style nonce={nonce}>{`${accentCssVariables(site.config.accentColor)}${pageStyles}`}</style>
      </>
    );
    const copyScript = enableClipboard ? `<script nonce="${nonce}">${clipboardScript}</script>` : '';
    context.set('Cache-Control', 'no-store');
    // Keep Origin on same-origin form submissions while suppressing external referrers.
    context.set('Referrer-Policy', 'same-origin');
    context.set(
      'Content-Security-Policy',
      `default-src 'none'; img-src data:; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`
    );
    context.type = 'html';
    context.body = `<!doctype html><html lang="en"><head>${head}</head><body>${body}${copyScript}</body></html>`;
  } finally {
    sheet.seal();
  }
}
