import React from 'react';

export interface TextSegment {
  text: string;
  code: boolean;
}

// The help copy is plain text, so code is recognised by shape rather than by markup:
// dotted paths (site.config.accentColor, headerOptions.hideSiteTitle=false), camelCase and PascalCase identifiers,
// snake_case names and long kebab-case file names.
const CODE_PATTERN = new RegExp(
  [
    String.raw`[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+(?:=\w+)?`,
    String.raw`[a-z]+(?:[A-Z][a-z0-9]*)+(?:=\w+)?`,
    String.raw`(?:[A-Z][a-z0-9]+){2,}`,
    String.raw`[a-z]+(?:_[a-z0-9]+)+`,
    String.raw`[a-z]+(?:-[a-z]+){2,}`,
  ].join('|'),
  'g'
);

/** "e.g." and "i.e." look like dotted paths but are not code. */
function looksLikeAbbreviation(token: string) {
  return token.split('.').every(part => part.length <= 2);
}

export function splitCodeSegments(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let last = 0;

  for (const match of text.matchAll(new RegExp(String.raw`\b(?:${CODE_PATTERN.source})`, 'g'))) {
    const token = match[0];
    const start = match.index ?? 0;
    if (looksLikeAbbreviation(token)) continue;
    if (start > last) segments.push({ text: text.slice(last, start), code: false });
    segments.push({ text: token, code: true });
    last = start + token.length;
  }

  if (last < text.length) segments.push({ text: text.slice(last), code: false });
  return segments;
}

/** Plain text with code-like parts set in a monospace style. */
export function CodeText({ children }: { children: string }) {
  return (
    <>
      {splitCodeSegments(children).map((segment, index) =>
        segment.code ? (
          <code
            key={index}
            className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.85em] text-slate-800 wrap-anywhere"
          >
            {segment.text}
          </code>
        ) : (
          <React.Fragment key={index}>{segment.text}</React.Fragment>
        )
      )}
    </>
  );
}
