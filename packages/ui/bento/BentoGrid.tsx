'use client';
import type { ReactNode } from 'react';
import { Link } from 'solito/link';
import { BentoReveal, BentoRevealItem } from '../motion-recipes/BentoReveal';
import { Article, Section, Text, View } from '../tw';
import { bentoLayout, bentoProblems, compactSequence, type BentoModuleSpec, type BentoRegisterId } from './rules.ts';

// @acme/ui has no Node types; Metro and Next both inline this expression at build time.
declare const process: { readonly env: { readonly NODE_ENV?: string } };

export interface BentoModule extends BentoModuleSpec {
  /** The module's photograph and copy; the action link is drawn below it. */
  readonly content: ReactNode;
}

export interface BentoGridProps {
  register: BentoRegisterId;
  /** Desktop reading order; `bentoLayout` packs them into bands. */
  modules: readonly BentoModule[];
  /** Id of the heading that names this block. */
  'aria-labelledby'?: string;
  className?: string;
}

// Literal class names so the Tailwind and Uniwind scanners see every one.
// Widths come from flex-grow over a zero basis, so the gaps are shared out
// before the 12ths are: no percentage widths, no calc().
const GROW: Record<number, string> = {
  1: 'grow-1', 2: 'grow-2', 3: 'grow-3', 4: 'grow-4', 5: 'grow-5', 6: 'grow-6',
  7: 'grow-7', 8: 'grow-8', 9: 'grow-9', 10: 'grow-10', 11: 'grow-11', 12: 'grow-12',
};
// One row is 24rem: room for a photo, a two-line caption and the action.
const BAND_MIN_HEIGHT: Record<number, string> = { 1: 'min-h-96', 2: 'min-h-192', 3: 'min-h-288' };

function ModuleCard({ module, className }: { module: BentoModule; className?: string }) {
  return (
    <Article className={`overflow-hidden border border-border bg-surface-raised ${className ?? ''}`}>
      <View className="flex-1">{module.content}</View>
      <View className="px-5 pb-5 pt-3">
        <Link href={module.action.href}>
          <Text className={`min-h-11 py-3 font-semibold text-text underline ${module.dominant ? 'text-lg' : 'text-base'}`}>{module.action.label}</Text>
        </Link>
      </View>
    </Article>
  );
}

/**
 * A register bento (B1 to B7). Below `md` the modules stack in `compactOrder`;
 * from `md` they sit in bands of columns on a 12-column grid. Both trees are
 * rendered and one is hidden with display classes, the same way the direction
 * screens swap their lifestyle photo at `lg`, so a phone is right at first
 * paint on the web without guessing the viewport during server rendering.
 *
 * Each tree is its own `BentoReveal` (motion-recipes): the modules rise in
 * reading order, one stagger apart, the first time that tree is in view. The
 * hidden tree is never in view, so it never plays; if the window crosses
 * `md`, the tree that appears plays when it is seen. Focusing a module
 * settles the reveal, and under reduced motion the modules are at rest.
 */
export function BentoGrid({ register, modules, className, ...labelled }: BentoGridProps) {
  const problems = bentoProblems({ register, modules });
  if (problems.length > 0 && process.env.NODE_ENV !== 'production') {
    throw new Error(`BentoGrid ${register} breaks the bento register:\n- ${problems.join('\n- ')}`);
  }
  // A reveal needs at least one module (bentoRevealMotion); an empty block draws nothing.
  if (modules.length === 0) return null;

  const { bands } = bentoLayout(modules);
  const byId = new Map(modules.map((m) => [m.id, m]));
  const compact = compactSequence(modules);
  const hasDesktop = bands.length > 0;
  // The desktop stagger follows the bands as they are drawn, top to bottom.
  const desktopOrder = bands.flatMap((band) => band.columns.flatMap((column) => column.ids));

  return (
    <Section aria-labelledby={labelled['aria-labelledby']} className={`w-full ${className ?? ''}`}>
      <BentoReveal count={compact.length} className={`flex flex-col gap-4 ${hasDesktop ? 'md:hidden' : ''}`}>
        {compact.map((m, i) => (
          <BentoRevealItem key={m.id} index={i}>
            <ModuleCard module={m} />
          </BentoRevealItem>
        ))}
      </BentoReveal>
      {hasDesktop ? (
        <BentoReveal count={desktopOrder.length} className="hidden flex-col gap-4 md:flex">
          {bands.map((band) => (
            <View key={band.columns[0]?.ids[0]} className={`flex-row gap-4 ${BAND_MIN_HEIGHT[band.rows] ?? ''}`}>
              {band.columns.map((column) => (
                <View key={column.ids[0]} className={`basis-0 gap-4 ${GROW[column.cols] ?? ''}`}>
                  {column.ids.map((id) => {
                    const m = byId.get(id);
                    return m ? (
                      <BentoRevealItem key={id} index={desktopOrder.indexOf(id)} className={`flex basis-0 flex-col ${GROW[m.span.rows] ?? ''}`}>
                        <ModuleCard module={m} className="flex-1" />
                      </BentoRevealItem>
                    ) : null;
                  })}
                </View>
              ))}
            </View>
          ))}
        </BentoReveal>
      ) : null}
    </Section>
  );
}
