/// <reference path="./html/styles.d.ts" />
'use client';
import { cloneElement, useEffect, useId, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { Text, View } from './html/elements.web';
import './html/host.css';
import type { TooltipProps } from './Tooltip.types';

export function Tooltip({ label, children }: TooltipProps) {
  const id = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [active, setActive] = useState({ hovered: false, focused: false, dismissed: false });
  const open = !active.dismissed && (active.hovered || active.focused);
  const [position, setPosition] = useState({ left: 8, top: 8 });
  const trigger = children as ReactElement<{ 'aria-describedby'?: string }>;
  const describedBy = [trigger.props['aria-describedby'], id].filter(Boolean).join(' ');

  function enter() {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current);
    setActive((state) => ({ ...state, hovered: true, dismissed: false }));
  }
  function leave() {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setActive((state) => ({ ...state, hovered: false })), 120);
  }
  useEffect(() => () => { if (closeTimer.current !== null) clearTimeout(closeTimer.current); }, []);
  useLayoutEffect(() => {
    if (!open) return;
    function measure() {
      if (!anchor.current || !bubble.current) return;
      const box = anchor.current.getBoundingClientRect();
      const tip = bubble.current.getBoundingClientRect();
      const left = Math.max(8, Math.min(box.left + (box.width - tip.width) / 2, window.innerWidth - tip.width - 8));
      const above = box.top - tip.height - 4;
      const top = Math.max(8, Math.min(above >= 8 ? above : box.bottom + 4, window.innerHeight - tip.height - 8));
      setPosition({ left, top });
    }
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [open, label]);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === 'Escape') setActive((state) => ({ ...state, dismissed: true }));
    }
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [open]);

  return (
    <View ref={anchor} className="acme-tooltip-anchor" onMouseEnter={enter} onMouseLeave={leave}
      onFocus={() => setActive((state) => ({ ...state, focused: true, dismissed: false }))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActive((state) => ({ ...state, focused: false }));
      }}>
      {cloneElement(trigger, { 'aria-describedby': describedBy })}
      <Text id={id} ref={bubble} role="tooltip" className="acme-tooltip" hidden={!open} style={position}>{label}</Text>
    </View>
  );
}
