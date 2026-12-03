import { InternationalString } from '@iiif/presentation-3';
import React from 'react';
import { LocaleString } from './LocaleString';

export interface RichSelectionGridProps {
  items: Array<{
    id: string;
    label: InternationalString;
    description?: InternationalString;
  }>;
  selected: string[];
  onSelect: (id: string) => void;
}

const itemClass =
  'cursor-pointer rounded-[5px] border-2 border-[#eee] bg-white p-[1.8em] text-center font-[inherit] text-[length:inherit] text-inherit ' +
  'hover:border-[#ccc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#454aff] ' +
  'aria-pressed:border-[#454aff] aria-pressed:bg-[#f5f5ff] aria-pressed:hover:border-[#6c84fa]';

/** Pick one or more options from a grid of cards. Each card is a toggle button, so it works from the keyboard. */
export function RichSelectionGrid(props: RichSelectionGridProps) {
  return (
    <div className="mb-4 grid w-full grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] justify-between gap-[0.875em] bg-[inherit]">
      {props.items.map(item => {
        const isSelected = props.selected.indexOf(item.id) !== -1;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={isSelected}
            className={itemClass}
            onClick={() => props.onSelect(item.id)}
          >
            <LocaleString as="span" className="mb-[1em] block text-[1.2em]">
              {item.label}
            </LocaleString>
            <LocaleString
              as="span"
              className={`block text-[0.875em] ${isSelected ? 'text-[#4b549a]' : 'text-[#6b6b6b]'}`}
            >
              {item.description || { none: [''] }}
            </LocaleString>
          </button>
        );
      })}
      {props.items.length < 5 ? (
        <>
          <div aria-hidden="true" />
          <div aria-hidden="true" />
          <div aria-hidden="true" />
          <div aria-hidden="true" />
          <div aria-hidden="true" />
        </>
      ) : null}
    </div>
  );
}
