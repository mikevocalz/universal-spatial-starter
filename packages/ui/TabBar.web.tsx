'use client';
import type { ReactNode } from 'react';
import { tv } from 'tailwind-variants';
import { Link, Nav } from './html';
import { View, Text, Pressable } from './tw';
import { CornerCutFrame } from './neon/CornerCutFrame';
import { RADIUS_STEPS } from './surface-look';
import { TONE_CLASSES, resolveControlTone, toneInput, toneVariants, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

// Kit bottom tab bar: a raised bar with a `border` top edge, inactive tabs
// in `text-muted`, the active tab in `accent` with an accent indicator, and
// the emphasized centre tab on a raised tile at the control radius. Setting
// `preset` or `tone` opts into the labs look: a night bar under a tone
// keyline, the active tab a solid tone chip on a depth plate. Presentational:
// active state and handlers come in via props (the nav shell owns routing).
// The emphasized tile is drawn by CornerCutFrame, which takes px: the control step.
const CONTROL_RADIUS = RADIUS_STEPS.find((r) => r.className === 'rounded-md')!.px;

const tabBar = /*#__PURE__*/ tv({
  slots: {
    root: 'w-full',
    keyline: 'h-1 w-full',
    row: 'flex-row items-stretch px-1 pb-1.5 pt-1.5 md:px-4',
    tab:
      'group min-h-14 flex-1 items-center justify-center rounded-control px-0.5 ' +
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset',
    chip: 'relative min-w-14 items-center md:min-w-20',
    plate: 'absolute inset-0 translate-x-[3px] translate-y-[3px] rounded-control',
    face:
      'items-center gap-1 rounded-control px-2 py-1.5 transition-colors duration-fast motion-reduce:transition-none md:flex-row md:gap-2 md:px-3',
    label: 'font-display text-xs leading-tight md:text-sm',
    emphasis: '-mt-5 items-center gap-1',
    emphasisLabel: 'font-display text-xs leading-tight md:text-sm',
    faceOn: '',
    labelOn: '',
    indicator: 'absolute inset-x-3 -top-1.5 h-0.5 rounded-xs bg-accent',
    tile: 'h-12 w-14 items-center justify-center rounded-control border border-border bg-surface-raised',
  },
  variants: {
    neon: {
      false: { root: 'border-t border-border bg-surface-raised' },
      true: { root: 'bg-ink-950', row: 'border-t-2 border-ink-800' },
    },
    // Active chip parts read the tone table: face, plate step, ink on the face.
    tone: toneVariants((c) => ({ keyline: c.face, emphasisLabel: c.text, plate: c.plate, faceOn: c.face, labelOn: c.onFace })),
    active: {
      true: { face: '' },
      false: {},
    },
  },
  compoundVariants: [
    { neon: false, active: true, class: { label: 'text-accent', emphasisLabel: 'text-accent' } },
    { neon: false, active: false, class: { face: 'group-hover:bg-surface-sunken', label: 'text-text-muted', emphasisLabel: 'text-text-muted' } },
    { neon: true, active: false, class: { face: 'group-hover:bg-ink-800', label: 'text-silver-300' } },
  ],
  defaultVariants: { active: false, neon: false },
});

/** State handed to an icon render function, so the glyph can match the chip. */
export interface TabIconState {
  active: boolean;
  /** Text-colour class for the icon: `accent` when active, `text-muted` otherwise (labs: the tone face's ink, silver). */
  colorClass: string;
}

export interface TabBarTab {
  key: string;
  label: string;
  /**
   * A node, or a function that gets the active state and the colour class to
   * use. Prefer the function: a static node cannot follow the chip colour.
   */
  icon: ReactNode | ((state: TabIconState) => ReactNode);
  active?: boolean;
  onPress?: () => void;
  /** Link destination in `semantics="navigation"` mode. */
  href?: string;
}

export interface TabBarProps {
  tabs: TabBarTab[];
  /** Key of a center tab rendered as a raised tile. */
  emphasizedKey?: string;
  /** Labs look: tone of the night bar's keyline and active chip; overrides `preset`. Leave out for the ATELIER face. */
  tone?: ControlTone;
  /** Labs look by preset. Leave out for the ATELIER face. */
  preset?: Preset;
  /**
   * 'tabs' (default) is the tab widget: `role="tablist"` with `role="tab"`
   * items and `aria-selected`. 'navigation' (04-components.md G15) is route
   * nav: links with `aria-current="page"` and no tab roles — navigating to a
   * section is not switching a tab panel.
   */
  semantics?: 'tabs' | 'navigation';
  className?: string;
}

const renderIcon = (icon: TabBarTab['icon'], state: TabIconState) =>
  typeof icon === 'function' ? icon(state) : icon;

export function TabBar({ tabs, emphasizedKey, tone: toneProp, preset, semantics = 'tabs', className }: TabBarProps) {
  const neon = toneProp != null || preset != null;
  const tone = resolveControlTone(toneProp, preset);
  const onFace = TONE_CLASSES[tone].onFace;
  const s = tabBar({ tone: neon ? tone : undefined, neon });
  const navMode = semantics === 'navigation';
  return (
    <Nav role={navMode ? undefined : 'tablist'} aria-label="Main navigation" className={s.root({ className })}>
      {neon ? <View aria-hidden className={s.keyline()} /> : null}
      <View className={s.row()}>
        {tabs.map((tab) => {
          const active = !!tab.active;
          const emphasized = tab.key === emphasizedKey;
          const quietColour = active ? 'text-accent' : 'text-text-muted';
          const body = emphasized ? (
                <View className={s.emphasis()}>
                  {neon ? (
                    <CornerCutFrame tone={toneInput(tone)} cut={12} radius={CONTROL_RADIUS} depth={4} glow={active ? 'low' : false} className="h-12 w-14 items-center justify-center">
                      {renderIcon(tab.icon, { active, colorClass: onFace })}
                    </CornerCutFrame>
                  ) : (
                    <View className={s.tile({ className: active ? 'border-accent' : '' })}>
                      {renderIcon(tab.icon, { active, colorClass: quietColour })}
                    </View>
                  )}
                  <Text className={s.emphasisLabel({ active })}>{tab.label}</Text>
                </View>
          ) : (
            <View className={s.chip()}>
              {active && neon ? <View aria-hidden className={s.plate()} /> : null}
              {active && !neon ? <View aria-hidden className={s.indicator()} /> : null}
              <View className={s.face({ active, className: active && neon ? s.faceOn() : undefined })}>
                {renderIcon(tab.icon, { active, colorClass: neon ? (active ? onFace : 'text-silver-300') : quietColour })}
                <Text className={s.label({ active, className: active && neon ? s.labelOn() : undefined })}>{tab.label}</Text>
              </View>
            </View>
          );
          // Navigation mode: a real link (or a plain pressable when no href is
          // wired yet) with aria-current, never the tab roles.
          if (navMode && tab.href) {
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-label={tab.label}
                aria-current={active ? 'page' : undefined}
                className={`${s.tab()} block no-underline`}
              >
                {body}
              </Link>
            );
          }
          return (
            <Pressable
              key={tab.key}
              role={navMode ? 'link' : 'tab'}
              aria-label={tab.label}
              aria-selected={navMode ? undefined : active}
              aria-current={navMode && active ? 'page' : undefined}
              onPress={tab.onPress}
              className={s.tab()}
            >
              {body}
            </Pressable>
          );
        })}
      </View>
    </Nav>
  );
}
