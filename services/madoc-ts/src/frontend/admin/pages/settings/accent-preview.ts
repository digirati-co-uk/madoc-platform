import { accentCssVariables } from '../../../shared/utility/make-color-accessible';

const PREVIEW_STYLE_ID = 'madoc-settings-accent-preview';

/**
 * Temporarily applies an accent colour to the whole admin interface, ahead of saving it.
 * Passing null removes the preview. The style is appended after the saved accent's style, so it wins until removed.
 */
export function applyAccentPreview(accent: string | null) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(PREVIEW_STYLE_ID);

  if (accent === null) {
    existing?.remove();
    return;
  }

  const style = existing || document.createElement('style');
  style.id = PREVIEW_STYLE_ID;
  style.textContent = accentCssVariables(accent);
  if (!existing) document.head.appendChild(style);
}
