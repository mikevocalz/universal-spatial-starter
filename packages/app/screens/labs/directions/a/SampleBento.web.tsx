'use client';
import type { ReactNode } from 'react';
import { Link } from 'solito/link';
import { BentoReveal, BentoRevealItem } from '@acme/ui/motion-recipes';
import { bentoLayout, bentoProblems, compactSequence, type BentoModuleSpec, type BentoRegisterId } from '@acme/ui/bento/rules';
import { Article, Section, Text, View } from '@acme/ui/tw';

// @acme/ui has no Node types; Next inlines this at build time.
declare const process: { readonly env: { readonly NODE_ENV?: string } };

export interface SampleBentoModule extends BentoModuleSpec {
  /** The module's photograph, filling it to the edge. */
  readonly media: ReactNode;
  readonly title: string;
  readonly body?: string;
  /** Compact (phone) frame: the photo's aspect class. */
  readonly compactAspect: string;
}

/*
 * The register bento drawn as a page of the sample book: photographs bleed to
 * each module's edge, a hairline grid holds them (the 1px gaps show the rule
 * colour behind), and each module carries a small label card crossing its
 * lower edge, like the tag stapled to a cloth sample. The layout is
 * `bentoLayout` from @acme/ui/bento/rules, checked by `bentoProblems`, so the
 * same register rules as `BentoGrid` and the Payload Bento block apply. One
 * tree for every width (BentoReveal needs one element per module): a column
 * in compact order on phones, explicit 12-column placements from `md`.
 */

// Literal class names so Tailwind sees every one.
const COL_START: Record<number, string> = { 1: 'md:col-start-1', 2: 'md:col-start-2', 3: 'md:col-start-3', 4: 'md:col-start-4', 5: 'md:col-start-5', 6: 'md:col-start-6', 7: 'md:col-start-7', 8: 'md:col-start-8', 9: 'md:col-start-9', 10: 'md:col-start-10', 11: 'md:col-start-11', 12: 'md:col-start-12' };
const COL_SPAN: Record<number, string> = { 1: 'md:col-span-1', 2: 'md:col-span-2', 3: 'md:col-span-3', 4: 'md:col-span-4', 5: 'md:col-span-5', 6: 'md:col-span-6', 7: 'md:col-span-7', 8: 'md:col-span-8', 9: 'md:col-span-9', 10: 'md:col-span-10', 11: 'md:col-span-11', 12: 'md:col-span-12' };
const ROW_START: Record<number, string> = { 1: 'md:row-start-1', 2: 'md:row-start-2', 3: 'md:row-start-3', 4: 'md:row-start-4', 5: 'md:row-start-5', 6: 'md:row-start-6', 7: 'md:row-start-7' };
const ROW_SPAN: Record<number, string> = { 1: 'md:row-span-1', 2: 'md:row-span-2', 3: 'md:row-span-3' };
const ORDER: Record<number, string> = { 1: 'order-1', 2: 'order-2', 3: 'order-3', 4: 'order-4', 5: 'order-5', 6: 'order-6', 7: 'order-7' };

/** Grid placement per module id, from the register's band packing. */
export function placements(modules: readonly BentoModuleSpec[]): Map<string, { col: number; row: number; cols: number; rows: number }> {
  const out = new Map<string, { col: number; row: number; cols: number; rows: number }>();
  const byId = new Map(modules.map((m) => [m.id, m]));
  let row = 1;
  for (const band of bentoLayout(modules).bands) {
    let col = 1;
    for (const column of band.columns) {
      let r = row;
      for (const id of column.ids) {
        const m = byId.get(id);
        if (!m) continue;
        out.set(id, { col, row: r, cols: m.span.cols, rows: m.span.rows });
        r += m.span.rows;
      }
      col += column.cols;
    }
    row += band.rows;
  }
  return out;
}

export function SampleBento({ register, modules, labelledBy }: { register: BentoRegisterId; modules: readonly SampleBentoModule[]; labelledBy: string }) {
  const problems = bentoProblems({ register, modules });
  if (problems.length > 0 && process.env.NODE_ENV !== 'production') {
    throw new Error(`${register} breaks the bento register:\n- ${problems.join('\n- ')}`);
  }
  const place = placements(modules);
  const compactIndex = new Map(compactSequence(modules).map((m, i) => [m.id, i + 1]));
  return (
    <Section aria-labelledby={labelledBy} className="w-full">
      <BentoReveal count={modules.length} className="flex w-full flex-col gap-px bg-border md:grid md:auto-rows-[19rem] md:grid-cols-12">
        {modules.map((m, i) => {
          const p = place.get(m.id);
          const at = p ? `${COL_START[p.col]} ${COL_SPAN[p.cols]} ${ROW_START[p.row]} ${ROW_SPAN[p.rows]}` : '';
          return (
            <BentoRevealItem key={m.id} index={i} className={`relative flex flex-col bg-bg ${ORDER[compactIndex.get(m.id) ?? i + 1]} md:order-none ${at}`}>
              <Article className="relative flex-1">
                <View className={`relative w-full overflow-hidden md:absolute md:inset-0 md:aspect-auto ${m.compactAspect}`}>{m.media}</View>
                <View className={`relative z-10 mx-4 -mt-10 mb-4 gap-1 self-start bg-surface-raised p-4 md:absolute md:bottom-4 md:left-4 md:m-0 ${m.dominant ? 'max-w-md' : 'max-w-xs'}`}>
                  <Text className={`font-display font-stretch-expanded font-bold text-text ${m.dominant ? 'text-2xl md:text-3xl' : 'text-lg'}`}>{m.title}</Text>
                  {m.body ? <Text className="font-sans text-sm leading-snug text-text-muted">{m.body}</Text> : null}
                  <Link href={m.action.href}>
                    <Text className="min-h-11 py-3 font-sans text-sm font-semibold text-accent underline">{m.action.label}</Text>
                  </Link>
                </View>
              </Article>
            </BentoRevealItem>
          );
        })}
      </BentoReveal>
    </Section>
  );
}
