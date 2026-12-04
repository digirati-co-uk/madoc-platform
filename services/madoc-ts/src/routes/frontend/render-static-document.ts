import { PassThrough, type Readable } from 'stream';
import type { StaticPageResponse } from '../../types/static-page';

const ssrHeadToken = '<!--ssr-head-->';
const ssrOutletToken = '<!--ssr-outlet-->';

export interface RenderedStaticDocument {
  language?: string;
  htmlAttributes: string;
  bodyAttributes: string;
  head: string;
  body?: string;
  bodyPrefix?: string;
  bodySuffix?: string;
  bodyStream?: Readable;
}

export function renderStaticDocument(template: string, renderResult: RenderedStaticDocument): StaticPageResponse {
  const escapedLanguage = renderResult.language?.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const htmlAttributes = [escapedLanguage ? `lang="${escapedLanguage}"` : '', renderResult.htmlAttributes]
    .filter(Boolean)
    .join(' ');
  const withInjectedHeadAndAttributes = template
    .replace(ssrHeadToken, renderResult.head)
    .replace('<html>', () => (htmlAttributes ? `<html ${htmlAttributes}>` : '<html>'))
    .replace('<body>', `<body ${renderResult.bodyAttributes}>`);

  if (
    renderResult.bodyStream &&
    typeof renderResult.bodyPrefix === 'string' &&
    typeof renderResult.bodySuffix === 'string'
  ) {
    const outletIndex = withInjectedHeadAndAttributes.indexOf(ssrOutletToken);

    if (outletIndex === -1) {
      renderResult.bodyStream.destroy();
      return withInjectedHeadAndAttributes;
    }

    const beforeOutlet = withInjectedHeadAndAttributes.slice(0, outletIndex);
    const afterOutlet = withInjectedHeadAndAttributes.slice(outletIndex + ssrOutletToken.length);
    const responseStream = new PassThrough();
    responseStream.once('close', () => renderResult.bodyStream?.destroy());

    responseStream.write(beforeOutlet);
    responseStream.write(renderResult.bodyPrefix);

    renderResult.bodyStream.on('error', error => {
      responseStream.destroy(error);
    });

    renderResult.bodyStream.on('end', () => {
      responseStream.end(`${renderResult.bodySuffix}${afterOutlet}`);
    });

    renderResult.bodyStream.pipe(responseStream, { end: false });

    return {
      stream: responseStream,
      contentType: 'text/html; charset=utf-8',
    };
  }

  const bodyContent = typeof renderResult.body === 'string' ? renderResult.body : '';
  return withInjectedHeadAndAttributes.replace(ssrOutletToken, bodyContent);
}
