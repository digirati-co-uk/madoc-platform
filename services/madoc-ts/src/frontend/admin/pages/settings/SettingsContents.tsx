import { useTranslation } from 'react-i18next';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface SettingsContentsItem {
  id: string;
  title: string;
}

/** The admin content scrolls inside its own container rather than the window. */
function getScrollParent(element: HTMLElement | null): HTMLElement | Window {
  let node = element?.parentElement || null;
  while (node) {
    const overflow = getComputedStyle(node).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return node;
    node = node.parentElement;
  }
  return window;
}

/** The last section whose top has scrolled past a line just under the top of the scroller. */
function useActiveSection(ids: string[], anchor: React.RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(ids[0]);

  useEffect(() => {
    const scroller = getScrollParent(anchor.current);
    let frame = 0;

    const compute = () => {
      frame = 0;
      const isWindow = scroller === window;
      const element = isWindow ? document.documentElement : (scroller as HTMLElement);
      const scrollTop = isWindow ? window.scrollY : element.scrollTop;
      const viewportHeight = isWindow ? window.innerHeight : element.clientHeight;
      const viewportTop = isWindow ? 0 : element.getBoundingClientRect().top;
      const line = viewportTop + 120;
      const atBottom = scrollTop > 0 && scrollTop + viewportHeight >= element.scrollHeight - 4;

      let current = ids[0];
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= line) current = id;
      }
      setActive(atBottom ? ids[ids.length - 1] : current);
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(compute);
    };

    scroller.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      scroller.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [ids, anchor]);

  return [active, setActive] as const;
}

/**
 * "On this page" for wide screens: a right-hand rail, like a documentation site. The current section is shown in black
 * with a bar on the right edge that slides between sections.
 */
export function SettingsContents({ items }: { items: SettingsContentsItem[] }) {
  const { t } = useTranslation();
  const root = useRef<HTMLElement>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const ids = React.useMemo(() => items.map(item => item.id), [items]);
  const [active, setActive] = useActiveSection(ids, root);
  const [bar, setBar] = useState<{ top: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const element = itemRefs.current[active];
    if (element) setBar({ top: element.offsetTop, height: element.offsetHeight });
  }, [active, items]);

  const go = useCallback(
    (event: React.MouseEvent, id: string) => {
      event.preventDefault();
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActive(id);
    },
    [setActive]
  );

  if (items.length < 2) return null;

  return (
    <nav ref={root} aria-label={t('On this page')} className="text-sm">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{t('On this page')}</div>
      <div className="relative border-r border-slate-200">
        {bar ? (
          <span
            aria-hidden="true"
            className="absolute -right-px w-0.5 bg-slate-900 transition-[transform,height] duration-300 ease-out motion-reduce:transition-none"
            style={{ top: 0, height: bar.height, transform: `translateY(${bar.top}px)` }}
          />
        ) : null}
        <ul className="m-0 list-none p-0">
          {items.map(item => (
            <li key={item.id} className="m-0 p-0">
              <a
                ref={element => {
                  itemRefs.current[item.id] = element;
                }}
                href={`#${item.id}`}
                aria-current={active === item.id ? 'location' : undefined}
                onClick={event => go(event, item.id)}
                className={
                  'block py-1.5 pr-4 no-underline transition-colors duration-200 hover:text-slate-900 hover:no-underline focus-visible:outline focus-visible:outline-2 ' +
                  (active === item.id ? 'font-medium text-slate-900' : 'text-slate-500')
                }
              >
                {item.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
