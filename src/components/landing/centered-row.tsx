'use client';

import { Children, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Phones: a row of cards to swipe through that opens on its middle card, with the cards either side
 * peeking in, and dots under it showing (and choosing) the card in view. Where the row fits without
 * scrolling (tablets and up, laid out as a grid by `className`), it does nothing and the dots are hidden.
 */
export function CenteredRow({ className, label, children }: { className?: string; label: string; children: ReactNode }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const count = Children.count(children);
  const middle = Math.floor((count - 1) / 2);
  const [active, setActive] = useState(middle);

  /** Scrolls so card `i` sits in the middle of the row. */
  const centre = (i: number, behavior: ScrollBehavior) => {
    const row = rowRef.current;
    const card = row?.children[i] as HTMLElement | undefined;
    if (!row || !card) return;
    row.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - row.clientWidth / 2, behavior });
  };

  // Before the first paint, so the row is never seen starting at the left edge and jumping.
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (row && row.scrollWidth > row.clientWidth) centre(middle, 'instant');
  }, [middle]);

  function onScroll() {
    const row = rowRef.current;
    if (!row) return;
    const mid = row.scrollLeft + row.clientWidth / 2;
    let nearest = 0;
    let best = Infinity;
    Array.from(row.children).forEach((el, i) => {
      const card = el as HTMLElement;
      const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid);
      if (distance < best) {
        best = distance;
        nearest = i;
      }
    });
    setActive(nearest);
  }

  return (
    <>
      <div ref={rowRef} onScroll={onScroll} className={cn('relative', className)}>
        {children}
      </div>
      {count > 1 && (
        <div className="mt-4 flex justify-center gap-1.5 sm:hidden" role="group" aria-label={label}>
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => centre(i, 'smooth')}
              aria-label={`Show card ${i + 1} of ${count}`}
              aria-current={i === active ? 'true' : undefined}
              className="flex h-6 cursor-pointer items-center px-0.5"
            >
              <span className={cn('block h-1.5 rounded-full transition-all duration-300', i === active ? 'w-5 bg-brand-gradient' : 'w-1.5 bg-[#e0cdb4]')} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
