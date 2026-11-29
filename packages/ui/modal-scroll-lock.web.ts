'use client';
/**
 * Page scroll lock for web modals. `showModal()` makes the page inert but
 * still lets the wheel scroll it behind the dialog. Counted, so a drawer and
 * a dialog open together release the lock only when both close.
 */
let holders = 0;
let previous = { overflow: '', gutter: '' };

export function lockPageScroll(): () => void {
  const root = document.documentElement;
  if (holders === 0) {
    previous = { overflow: root.style.overflow, gutter: root.style.scrollbarGutter };
    // The gutter keeps the page from shifting when its scrollbar goes away.
    root.style.scrollbarGutter = 'stable';
    root.style.overflow = 'hidden';
  }
  holders += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders === 0) {
      root.style.overflow = previous.overflow;
      root.style.scrollbarGutter = previous.gutter;
    }
  };
}
