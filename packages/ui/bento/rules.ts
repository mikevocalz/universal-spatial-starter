/**
 * The bento register (master prompt W1; docs/design/STORE-CONTRACT.md §5) as
 * data checks. `BentoGrid` throws on these in development, and the Payload
 * Bento block (W5) runs the same checks server-side, so this file imports no
 * React or React Native.
 *
 * Layout model. Spans sit on a 12-column desktop grid, read in module order
 * and packed into bands. The first module of a band sets the band's height in
 * rows. Each later module either opens a new column beside the last one, or,
 * while the last column is shorter than the band, stacks under it at the same
 * width. A band closes when its columns add up to exactly 12. B1 packs as:
 *
 *   band 1 (2 rows): [ room 7x2 ] [ material 5x1 / delivery 5x1 ]
 *   band 2 (1 row):  [ walnut 4x1 ] [ dining 8x1 ]
 *
 * Bands render as flex rows and columns as flex columns, which React Native
 * can draw without CSS grid.
 *
 * Placement (at most two bentos per route, never adjacent) is checked over
 * source files by placement.test.ts.
 */

export type BentoRegisterId = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6' | 'B7';

export const BENTO_REGISTER: readonly BentoRegisterId[] = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7'];

export const BENTO_COLUMNS = 12;
export const BENTO_MAX_ROWS = 3;
export const BENTO_MIN_MODULES = 4;
export const BENTO_MAX_MODULES = 7;

export interface BentoAction {
  readonly label: string;
  readonly href: string;
}

export interface BentoModuleSpec {
  readonly id: string;
  /** Size on the 12-column desktop grid. */
  readonly span: { readonly cols: number; readonly rows: number };
  readonly dominant?: boolean;
  /** Position in the single column below `md`; the modules' values are a permutation of 1..n. */
  readonly compactOrder: number;
  readonly action: BentoAction;
}

export interface BentoSpec {
  readonly register: BentoRegisterId;
  readonly modules: readonly BentoModuleSpec[];
}

export interface BentoColumn {
  readonly cols: number;
  /** Module ids stacked top to bottom. */
  readonly ids: readonly string[];
}

export interface BentoBand {
  readonly rows: number;
  readonly columns: readonly BentoColumn[];
}

const area = (m: BentoModuleSpec) => m.span.cols * m.span.rows;

const validSpan = ({ span }: BentoModuleSpec) =>
  Number.isInteger(span.cols) &&
  Number.isInteger(span.rows) &&
  span.cols >= 1 &&
  span.cols <= BENTO_COLUMNS &&
  span.rows >= 1 &&
  span.rows <= BENTO_MAX_ROWS;

/**
 * Packs modules into bands. `problems` is empty when the spans tile the grid;
 * packing stops at the first problem, since later positions depend on it.
 */
export function bentoLayout(modules: readonly BentoModuleSpec[]): { bands: BentoBand[]; problems: string[] } {
  const bands: { rows: number; columns: { cols: number; ids: string[]; filled: number }[] }[] = [];
  const fail = (problem: string) => ({ bands: [], problems: [problem] });
  let band: (typeof bands)[number] | null = null;
  let used = 0;

  for (const m of modules) {
    if (!validSpan(m)) return fail(`"${m.id}" has an invalid span, so the grid cannot be laid out`);
    const { cols, rows } = m.span;
    if (!band) {
      band = { rows, columns: [] };
      bands.push(band);
      used = 0;
    }
    const last = band.columns.at(-1);
    if (last && last.filled < band.rows) {
      if (cols !== last.cols) {
        return fail(`"${m.id}" is ${cols} columns wide but stacks under "${last.ids[0]}", which is ${last.cols}`);
      }
      if (last.filled + rows > band.rows) {
        return fail(`"${m.id}" (${rows} rows) does not fit under "${last.ids.at(-1)}": the band is ${band.rows} rows tall and ${last.filled} are filled`);
      }
      last.ids.push(m.id);
      last.filled += rows;
    } else {
      if (used + cols > BENTO_COLUMNS) {
        return fail(`"${m.id}" (${cols} columns) overflows the 12-column row: ${used} already used`);
      }
      if (rows > band.rows) {
        return fail(`"${m.id}" is ${rows} rows tall, taller than its band (${band.rows}); put the taller module first in the band`);
      }
      band.columns.push({ cols, ids: [m.id], filled: rows });
      used += cols;
    }
    const open = band.columns.at(-1);
    if (used === BENTO_COLUMNS && open && open.filled === band.rows) band = null;
  }

  if (band) {
    const open = band.columns.at(-1);
    if (open && open.filled < band.rows) {
      return fail(`the column under "${open.ids[0]}" fills ${open.filled} of the band's ${band.rows} rows`);
    }
    return fail(`the row ending at "${open?.ids.at(-1)}" fills ${used} of 12 columns`);
  }

  return {
    bands: bands.map((b) => ({ rows: b.rows, columns: b.columns.map(({ cols, ids }) => ({ cols, ids })) })),
    problems: [],
  };
}

/** Every register rule the spec breaks, worded for the editor who wrote it. Empty means valid. */
export function bentoProblems(spec: BentoSpec): string[] {
  const { register, modules } = spec;
  const problems: string[] = [];

  if (!BENTO_REGISTER.includes(register)) problems.push(`register "${register}" is not one of B1 to B7`);

  const n = modules.length;
  if (n < BENTO_MIN_MODULES || n > BENTO_MAX_MODULES) {
    problems.push(`${register} has ${n} modules; a bento needs ${BENTO_MIN_MODULES} to ${BENTO_MAX_MODULES}`);
  }

  const seen = new Set<string>();
  for (const m of modules) {
    if (!m.id.trim()) problems.push('a module has no id');
    else if (seen.has(m.id)) problems.push(`module id "${m.id}" is used more than once`);
    seen.add(m.id);
    if (!validSpan(m)) {
      problems.push(`"${m.id}" span must be whole numbers: 1 to ${BENTO_COLUMNS} columns, 1 to ${BENTO_MAX_ROWS} rows; got ${m.span.cols}x${m.span.rows}`);
    }
    if (!m.action.label.trim()) problems.push(`"${m.id}" has no action label`);
    if (!m.action.href.trim()) problems.push(`"${m.id}" has no action href`);
  }

  const dominant = modules.filter((m) => m.dominant);
  if (dominant.length !== 1) {
    problems.push(`exactly one module must be dominant; found ${dominant.length}`);
  } else {
    const lead = dominant[0]!;
    for (const m of modules) {
      if (m !== lead && area(m) >= area(lead)) {
        problems.push(`dominant "${lead.id}" (${area(lead)} cells) must be larger than every other module; "${m.id}" has ${area(m)}`);
      }
    }
  }

  const [first, ...rest] = modules;
  if (first && rest.length > 0 && rest.every((m) => m.span.cols === first.span.cols && m.span.rows === first.span.rows)) {
    problems.push(`every module has the same span (${first.span.cols}x${first.span.rows}); a bento needs asymmetric spans`);
  }

  const orders = modules.map((m) => m.compactOrder);
  const sorted = [...orders].sort((a, b) => a - b);
  if (!sorted.every((value, i) => value === i + 1)) {
    problems.push(`compactOrder must be a permutation of 1 to ${n}; got [${orders.join(', ')}]`);
  }

  if (modules.every(validSpan)) problems.push(...bentoLayout(modules).problems);

  return problems;
}

/** Modules in their compact single-column order. Assumes a spec that passed `bentoProblems`. */
export function compactSequence<M extends BentoModuleSpec>(modules: readonly M[]): M[] {
  return [...modules].sort((a, b) => a.compactOrder - b.compactOrder);
}

/**
 * The module sizes an editor can pick in the Payload Bento block. Editors
 * choose a size, never a raw span, so every module is one the grid was
 * designed for; the block's validation then runs {@link bentoProblems}.
 */
export const BENTO_SIZES = {
  '7x2': { cols: 7, rows: 2, label: 'Lead, 7 columns by 2 rows' },
  '8x2': { cols: 8, rows: 2, label: 'Lead, 8 columns by 2 rows' },
  '6x2': { cols: 6, rows: 2, label: 'Tall, 6 columns by 2 rows' },
  '4x2': { cols: 4, rows: 2, label: 'Tall, 4 columns by 2 rows' },
  '12x1': { cols: 12, rows: 1, label: 'Full width, 1 row' },
  '8x1': { cols: 8, rows: 1, label: 'Wide, 8 columns' },
  '6x1': { cols: 6, rows: 1, label: 'Half, 6 columns' },
  '5x1': { cols: 5, rows: 1, label: 'Side, 5 columns' },
  '4x1': { cols: 4, rows: 1, label: 'Third, 4 columns' },
  '3x1': { cols: 3, rows: 1, label: 'Quarter, 3 columns' },
} as const;

export type BentoSize = keyof typeof BENTO_SIZES;

export const isBentoSize = (value: unknown): value is BentoSize => typeof value === 'string' && Object.hasOwn(BENTO_SIZES, value);

/** A bento module row as the CMS stores it. Unknown values come through as they are and fail {@link bentoProblems}. */
export interface BentoRow {
  readonly moduleId?: unknown;
  readonly size?: unknown;
  readonly dominant?: unknown;
  readonly action?: { readonly label?: unknown; readonly href?: unknown } | null;
}

/** Saved module rows as the register reads them. The phone order is the row order. */
export function bentoSpecFromRows(rows: readonly BentoRow[]): BentoModuleSpec[] {
  return rows.map((row, index) => {
    const size = isBentoSize(row.size) ? BENTO_SIZES[row.size] : { cols: 0, rows: 0 };
    return {
      id: typeof row.moduleId === 'string' ? row.moduleId : '',
      span: { cols: size.cols, rows: size.rows },
      dominant: row.dominant === true,
      compactOrder: index + 1,
      action: { label: typeof row.action?.label === 'string' ? row.action.label : '', href: typeof row.action?.href === 'string' ? row.action.href : '' },
    };
  });
}
