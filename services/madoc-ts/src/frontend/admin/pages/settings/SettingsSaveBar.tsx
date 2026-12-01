import { useTranslation } from 'react-i18next';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SettingsButton as Button } from './SettingsButton';

interface SettingsSaveBarProps {
  dirty: boolean;
  saving: boolean;
  onDiscard: () => void;
}

const CONTENT_PADDING = 20;

/**
 * Fixed to the bottom of the viewport. The admin scroller has bottom padding, which makes `position: sticky` unreliable,
 * so a placeholder in the page flow measures where the content column is and the bar lines up with it.
 * The right padding keeps the controls clear of the floating Ask Madoc button.
 */
export function SettingsSaveBar({ dirty, saving, onDiscard }: SettingsSaveBarProps) {
  const { t } = useTranslation();
  const placeholder = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const element = placeholder.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      setBox({ left: rect.left - CONTENT_PADDING, width: rect.width + CONTENT_PADDING * 2 });
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return (
    <>
      <div ref={placeholder} aria-hidden="true" className="h-16" />
      <div
        style={box ? { left: box.left, width: box.width } : { left: 0, right: 0 }}
        className="fixed bottom-0 z-40 flex items-center gap-4 border-t border-slate-200 bg-white py-3 pl-5 pr-24 shadow-[0_-4px_12px_rgba(15,23,42,0.08)]"
      >
        <Button
          variant="primary"
          type="submit"

          disabled={saving || !dirty}
        >
          {saving ? t('Saving…') : t('Save changes')}
        </Button>
        <div role="status" className="flex items-center gap-3 text-sm text-slate-600">
          {dirty ? (
            <>
              <span>{t('You have unsaved changes.')}</span>
              <Button variant="link" type="button" onClick={onDiscard}>
                {t('Discard changes')}
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
