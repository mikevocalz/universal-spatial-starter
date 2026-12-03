# Plainsawn: ATELIER's motif family

Skill: Anthropic `algorithmic-art` (`skills/anthropic/algorithmic-art/SKILL.md`, upstream `6e83444`), loaded through the Skill tool and read from the vendored copy; its `templates/viewer.html` was read at the pinned upstream URL in `skills/anthropic/SOURCE.md` and used as the starting point for the authoring viewer, outside the repo.

Files: `packages/assets/motif/` (exports in `packages/assets/motif/index.ts`, `@acme/assets/motif`). Provenance: `docs/SOURCE_PROVENANCE.md`, "Plainsawn motif".

## Why wood grain

The spec offers grain, weave or contour, derived from the catalog's materials. In `packages/assets/seed/products.json` (50 products), 24 offer walnut or natural oak as a material option, and 38 carry wood either as an option or in their construction (`designNote` names oak, walnut, ash, timber or wood). The seven upholstery and leather materials are on 25 products, travertine on 10. Wood is on the most pieces, and it is also the one material whose pattern has a cause a buyer can see: a ring is a year. Weave was struck because it is on fewer products and its pattern has no visible cause; free contour lines are the generic line background a slop audit flags.

## The philosophy

A log is a stack of annual cones. A board is a plane through that stack. What a buyer calls grain is the set of lines where the plane crosses each year's latewood. Plainsawn builds the log first and draws the board second: one ring-width series per seed, grown with the year-to-year memory real trees have (a good summer tends to follow a good summer), wider juvenile rings near the pith, a trunk that was never quite round, and a slow waviness along its length. Then it saws. Saw shallow to the pith and the rings open into the nested arches cabinetmakers call cathedral figure; saw across them and they run as near-parallel lines that drift out at the edges; let a branch pass through and the rings part around it and show the branch's own small rings.

Nothing in a drawing is noise for its own sake. Every line is the boundary of one year's growth, and the faint line beside it is where that year's latewood began, so the spacing of the pairs is the tree's weather. Two seeds give two trees. The same seed always gives the same board.

The interface stays neutral (tasteskill, `references/system.md` "Colour"; the ink map in [ROLE-MAPS.md](ROLE-MAPS.md)), so the motif is drawn in one colour role, `structure`, the grey the kit already uses for rules that carry meaning. It never takes the CTA ink or the sage accent, which belong to the primary action and to selection.

## The algorithm

Board coordinates `(u, v)` are the image's x and y in px. For the cathedral cuts (`flat`, `knot`), the board plane sits at distance `pith` from the tree's axis at `u = apexU · w` and leans away from it with slope `tilt`:

```
x = pith + (u − apexU·w) · tilt          y = v − centreV·h          z = u
r = hypot(x, y) · (1 + ecc · (noise(1.3 + cos θ · 0.8, 2.1 + sin θ · 0.8, z · 0.0021) − 0.5))
    + wave · 2 · (noise(z · 0.006, θ · 1.7 + 7.3) − 0.5)                 θ = atan2(y, x)
age(u, v) = ringIndex(r + taper · z · ringWidth)
```

For the `rift` cut: `r = 240 + (v − h/2) + runout · u · h + wave · 2 · (noise(u · 0.0016, 3.7) − 0.5)`.

For the `knot` cut the branch pulls the stem's rings toward it: `age −= pull · exp(−(q / reach)²)` with `q = hypot((u − knot.u·w) / ru, (v − knot.v·h) / rv)`; stem lines inside `q ≤ 1.08` are cut, and the branch draws `rings` noise-nudged ellipses of its own.

Ring widths (`growRings`), with p5's seeded `randomGaussian`:

```js
let g = 0;
for (let k = 0; k < years; k++) {
  g = 0.62 * g + 0.28 * randomGaussian();           // AR(1): growth remembers last year
  const juvenile = 1 + 0.9 * Math.exp(-k / 7);       // wide rings near the pith
  S.push(S[k] + ringWidth * juvenile * Math.exp(g)); // cumulative radius of each ring
  LF.push(clamp(latewood + 0.07 * randomGaussian(), 0.16, 0.48)); // latewood share of ring k
}
// ringIndex(R) = k + (R − S[k]) / (S[k+1] − S[k]) for S[k] ≤ R < S[k+1]
```

The age field is sampled on a 3 px grid and traced with marching squares (saddles resolved by the cell's centre value), joined into polylines by shared cell edges, smoothed with three passes of Chaikin corner cutting and simplified with Douglas-Peucker at 0.12 px. Integer ages give the ring boundaries (strong lines); `k − LF[k−1]` gives the start of each latewood band (soft lines). `randomSeed(seed)` and `noiseSeed(seed)` run before anything else, so a seed is a board.

## The family

| Motif | Placement | Size (CSS px) | Cut | Seed | ringWidth | years | pith | tilt | apexU | centreV | ecc | wave | taper | latewood | extra |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `empty` | empty states | 640 × 400 | flat | 1903 | 15 | 60 | 200 | 0.16 | 0.70 | 0.56 | 0.22 | 5 | 0.012 | 0.32 | |
| `not-found` | the 404 | 1280 × 720 | knot | 2711 | 22 | 70 | 330 | 0.13 | 0.78 | 0.50 | 0.20 | 7 | 0.010 | 0.30 | knot u 0.36, v 0.42, ru 54, rv 24, rings 5, pull 2.4, reach 3.6 |
| `divider` | section dividers | 1440 × 40 | rift | 4417 | 9 | 60 | | | | | 0 | 4 | 0 | 0.38 | runout 0.0003 |
| `studio-plus` | the Studio+ card | 800 × 500 | flat | 3109 | 15 | 70 | 200 | 0.20 | 0.62 | 0.30 | 0.22 | 4 | 0.012 | 0.34 | |
| `sign-in` | dashboard sign-in | 1440 × 900 | flat | 5501 | 26 | 70 | 420 | 0.12 | 0.74 | 0.48 | 0.20 | 8 | 0.008 | 0.30 | |

Strokes: ring boundaries `stroke-opacity 0.9`, width 1; latewood starts `stroke-opacity 0.5`, width 0.75; knot rings as ring boundaries. The masters keep `vector-effect="non-scaling-stroke"` so an inline drawing stays a hairline at any size.

## Files and how they are made

| Step | Where | Output |
|---|---|---|
| 1. Author | p5.js 1.7.0 (npm, in a scratch directory outside the repo), the algorithm above in `plainsawn.js` inside a viewer built from the skill's `templates/viewer.html` (seed controls, one slider per parameter), run headless in Playwright Chromium 1.65.1 | five colour-free master SVGs, plus preview PNGs that stay outside the repo |
| 2. Commit the masters | `packages/assets/motif/plainsawn-<name>.svg` | `stroke="currentColor"`, no colour value, no `rect`, `aria-hidden="true"` |
| 3. Paint per scheme | `node tooling/build-motif.mjs` (sharp from `apps/web`, tokens from `packages/theme/tokens.ts`) | `plainsawn-<name>-light.png`, `-dark.png` at 2x, transparent, painted with `semantic.structure`; `build.json` holds the master hashes and a hash of the role values |
| 4. Guard | `packages/assets/motif/motif.test.ts` (`pnpm --filter @acme/assets test`) | fails if a master carries a colour value or a `rect`, if a PNG is older than its master or the tokens, if a file lacks a provenance row, or if any package manifest names `p5` |

No p5 runtime and no HTML file is in the repo or any bundle. The full authoring sketch is reproduced below as documentation only; it is not a source file in the repo and no build reads it.

## Using it

`MOTIF[name]` gives `{ light, dark, width, height }`. A screen picks the PNG for its scheme; the transparent ground lets the surface under it show. The art is decorative: empty `alt`, no accessible name, nothing that a screen reader should announce. It never sits behind a product photograph or under body copy narrower than the art.

The only kit component with an art slot today is `EmptyState` (`illustration`). The other four placements have no slot yet: storefront screens use the page-local `RootEmptyState`, `apps/web/app/not-found.tsx` redirects to `/`, the kit has no divider component or art slot on `Card`, and the dashboard sign-in is Payload's stock login. All five were checked in a browser, light and dark; those renders are kept out of the release.

## Source sketch (p5.js 1.7.0, authoring only, not shipped)

`plainsawn.js`, sha256 `1f06d86985d90dd97d869d50ab244147c1a746650d009cc992fc52dd8dad249d`. It runs in global-mode p5.js 1.7.0 inside a viewer built from the skill's `templates/viewer.html`; `buildBoard(name)` and `boardSVG(board)` produced the committed masters.

```js
// PLAINSAWN: the ATELIER motif family (UI pass W6, lane ui-art).
//
// A log is a stack of annual cones. A board is a plane through that stack.
// What a buyer calls "grain" is the set of lines where the plane crosses each
// year's latewood. This sketch builds the log (one ring-width series per
// seed, grown with the year-to-year memory real trees have), saws one board
// from it, and draws only those crossing lines. Nothing is decorative noise:
// every line is a year of the tree.
//
// Cuts:
//   flat   plain-sawn walnut: the plane runs at a shallow angle to the pith,
//          so the rings open into nested arches (the "cathedral" figure)
//   knot   the flat cut with one branch passing through the board; the rings
//          part around it and the branch shows its own small rings
//   rift   rift-sawn oak: the plane runs across the rings, so they read as
//          near-parallel lines with slow run-out, for long thin strips
//
// Output is colour-free: every stroke is `currentColor` with an opacity step,
// and the repo's tooling/build-motif.mjs paints the scheme files from tokens.

/* global randomSeed, noiseSeed, random, randomGaussian, noise, createCanvas, pixelDensity, clear, stroke, strokeWeight, noFill, beginShape, vertex, endShape, color, resizeCanvas */

const VARIANTS = {
  // Empty states: a calm arch group, apex near the right third.
  empty: { w: 640, h: 400, cut: 'flat', seed: 1903, ringWidth: 15, years: 60, pith: 200, tilt: 0.16, apexU: 0.7, centreV: 0.56, ecc: 0.22, wave: 5, taper: 0.012, latewood: 0.32 },
  // The 404: the same board with a knot, slightly left of centre.
  'not-found': { w: 1280, h: 720, cut: 'knot', seed: 2711, ringWidth: 22, years: 70, pith: 330, tilt: 0.13, apexU: 0.78, centreV: 0.5, ecc: 0.2, wave: 7, taper: 0.01, latewood: 0.3, knot: { u: 0.36, v: 0.42, ru: 54, rv: 24, rings: 5, pull: 2.4, reach: 3.6 } },
  // Section dividers: a long rift-sawn strip, lines running out at the edges.
  divider: { w: 1440, h: 40, cut: 'rift', seed: 4417, ringWidth: 9, years: 60, runout: 0.0003, ecc: 0, wave: 4, taper: 0, latewood: 0.38 },
  // Studio+ card: the innermost arch opens across the top left, the quiet
  // part of the board, so the card's copy sits on it; rings gather along the bottom.
  'studio-plus': { w: 800, h: 500, cut: 'flat', seed: 3109, ringWidth: 15, years: 70, pith: 200, tilt: 0.2, apexU: 0.62, centreV: 0.3, ecc: 0.22, wave: 4, taper: 0.012, latewood: 0.34 },
  // Dashboard sign-in: the widest board, slow arches across the whole panel.
  'sign-in': { w: 1440, h: 900, cut: 'flat', seed: 5501, ringWidth: 26, years: 70, pith: 420, tilt: 0.12, apexU: 0.74, centreV: 0.48, ecc: 0.2, wave: 8, taper: 0.008, latewood: 0.3 },
};

const CELL = 3; // contour grid step in px

/**
 * One tree's ring widths. Growth has memory: a good year tends to follow a
 * good year (AR(1), phi 0.62), and juvenile wood near the pith grows wider.
 * Latewood takes a varying share of each ring.
 */
function growRings(p) {
  const S = [0];
  const LF = [];
  let g = 0;
  for (let k = 0; k < p.years; k++) {
    g = 0.62 * g + 0.28 * randomGaussian();
    const juvenile = 1 + 0.9 * Math.exp(-k / 7);
    const w = p.ringWidth * juvenile * Math.exp(g);
    S.push(S[k] + w);
    LF.push(Math.min(0.48, Math.max(0.16, p.latewood + 0.07 * randomGaussian())));
  }
  return { S, LF };
}

/** Radius → age in years (fractional), by the cumulative widths. */
function ageAt(R, S) {
  if (R <= 0) return 0;
  let lo = 0;
  let hi = S.length - 1;
  if (R >= S[hi]) return hi + (R - S[hi]) / (S[hi] - S[hi - 1]);
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (S[mid] <= R) lo = mid;
    else hi = mid;
  }
  return lo + (R - S[lo]) / (S[lo + 1] - S[lo]);
}

/** The age of the wood at board point (u, v), in px. */
function boardField(p, tree) {
  const apex = p.apexU * p.w;
  const mid = p.centreV * p.h;
  if (p.cut === 'rift') {
    return (u, v) => {
      // The plane runs across the rings: radius is mostly the cross position,
      // with a slow run-out along the length and a gentle wander.
      const r = 240 + (v - p.h / 2) + p.runout * u * p.h + p.wave * (noise(u * 0.0016, 3.7) - 0.5) * 2;
      return ageAt(r, tree.S);
    };
  }
  const base = (u, v) => {
    const x = p.pith + (u - apex) * p.tilt;
    const y = v - mid;
    const z = u;
    let r = Math.hypot(x, y);
    const th = Math.atan2(y, x);
    // Eccentric growth: the trunk was never round.
    r *= 1 + p.ecc * (noise(1.3 + Math.cos(th) * 0.8, 2.1 + Math.sin(th) * 0.8, z * 0.0021) - 0.5);
    // Figure: the slow waviness that makes walnut move under light.
    r += p.wave * (noise(z * 0.006, th * 1.7 + 7.3) - 0.5) * 2;
    return ageAt(r + p.taper * z * p.ringWidth, tree.S);
  };
  if (p.cut !== 'knot') return base;
  const k = p.knot;
  const ku = k.u * p.w;
  const kv = k.v * p.h;
  return (u, v) => {
    const q = Math.hypot((u - ku) / k.ru, (v - kv) / k.rv);
    // The branch pulls the stem's rings toward it: they part and wrap around.
    return base(u, v) - k.pull * Math.exp(-((q / k.reach) ** 2));
  };
}

// ---------------------------------------------------------------------------
// Marching squares on the age grid, joined into polylines by shared edges.

function sampleGrid(p, field) {
  const cols = Math.ceil(p.w / CELL) + 1;
  const rows = Math.ceil(p.h / CELL) + 1;
  const A = new Float64Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) A[j * cols + i] = field(i * CELL, j * CELL);
  return { A, cols, rows };
}

// Edge ids: horizontal edge (i,j)-(i+1,j) and vertical edge (i,j)-(i,j+1).
const SEGMENTS = {
  1: [[3, 2]], 2: [[2, 1]], 3: [[3, 1]], 4: [[0, 1]], 6: [[0, 2]], 7: [[0, 3]],
  8: [[0, 3]], 9: [[0, 2]], 11: [[0, 1]], 12: [[3, 1]], 13: [[1, 2]], 14: [[3, 2]],
};

function contour(grid, level) {
  const { A, cols, rows } = grid;
  const point = new Map();
  const links = new Map();
  const edgeId = (i, j, side) => {
    // side: 0 top, 1 right, 2 bottom, 3 left of cell (i, j)
    if (side === 0) return `h${i},${j}`;
    if (side === 2) return `h${i},${j + 1}`;
    if (side === 3) return `v${i},${j}`;
    return `v${i + 1},${j}`;
  };
  const at = (i, j) => A[j * cols + i];
  const interp = (i, j, side) => {
    const id = edgeId(i, j, side);
    if (point.has(id)) return id;
    let x0, y0, x1, y1;
    if (side === 0) [x0, y0, x1, y1] = [i, j, i + 1, j];
    else if (side === 2) [x0, y0, x1, y1] = [i, j + 1, i + 1, j + 1];
    else if (side === 3) [x0, y0, x1, y1] = [i, j, i, j + 1];
    else [x0, y0, x1, y1] = [i + 1, j, i + 1, j + 1];
    const a = at(x0, y0);
    const b = at(x1, y1);
    const t = (level - a) / (b - a);
    point.set(id, [(x0 + (x1 - x0) * t) * CELL, (y0 + (y1 - y0) * t) * CELL]);
    return id;
  };
  const link = (a, b) => {
    if (!links.has(a)) links.set(a, []);
    if (!links.has(b)) links.set(b, []);
    links.get(a).push(b);
    links.get(b).push(a);
  };
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const tl = at(i, j) >= level ? 8 : 0;
      const tr = at(i + 1, j) >= level ? 4 : 0;
      const br = at(i + 1, j + 1) >= level ? 2 : 0;
      const bl = at(i, j + 1) >= level ? 1 : 0;
      const c = tl | tr | br | bl;
      if (c === 0 || c === 15) continue;
      let pairs = SEGMENTS[c];
      if (c === 5 || c === 10) {
        const centre = (at(i, j) + at(i + 1, j) + at(i + 1, j + 1) + at(i, j + 1)) / 4 >= level;
        // Saddles: the centre value decides which diagonal pair of corners joins.
        if (c === 5) pairs = centre ? [[0, 3], [1, 2]] : [[0, 1], [3, 2]];
        else pairs = centre ? [[0, 1], [3, 2]] : [[0, 3], [1, 2]];
      }
      for (const [s0, s1] of pairs) link(interp(i, j, s0), interp(i, j, s1));
    }
  }
  // Walk chains: start at open ends first, then close the loops.
  const seen = new Set();
  const lines = [];
  const walk = (start) => {
    const line = [point.get(start)];
    seen.add(start);
    let cur = start;
    for (;;) {
      const next = (links.get(cur) || []).find((n) => !seen.has(n));
      if (!next) break;
      seen.add(next);
      line.push(point.get(next));
      cur = next;
    }
    if (line.length > 2) lines.push(line);
  };
  for (const [id, n] of links) if (n.length === 1 && !seen.has(id)) walk(id);
  for (const id of links.keys()) if (!seen.has(id)) walk(id);
  return lines;
}

/** Chaikin corner cutting: takes the grid's stair steps out of a contour. Ends stay put. */
function chaikin(line, passes = 3) {
  let pts = line;
  for (let n = 0; n < passes && pts.length > 2; n++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  return pts;
}

/** Douglas-Peucker, so the SVG carries the shape and not the grid. */
function simplify(line, tol) {
  if (line.length < 3) return line;
  const [fx, fy] = line[0];
  const [lx, ly] = line[line.length - 1];
  if (Math.hypot(lx - fx, ly - fy) < 1e-6) {
    // A closed loop has no chord to measure against: simplify each half.
    const half = line.length >> 1;
    return [...simplify(line.slice(0, half + 1), tol).slice(0, -1), ...simplify(line.slice(half), tol)];
  }
  const [ax, ay] = line[0];
  const [bx, by] = line[line.length - 1];
  const len = Math.hypot(bx - ax, by - ay) || 1;
  let worst = 0;
  let index = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const d = Math.abs((by - ay) * line[i][0] - (bx - ax) * line[i][1] + bx * ay - by * ax) / len;
    if (d > worst) [worst, index] = [d, i];
  }
  if (worst <= tol) return [line[0], line[line.length - 1]];
  return [...simplify(line.slice(0, index + 1), tol).slice(0, -1), ...simplify(line.slice(index), tol)];
}

// ---------------------------------------------------------------------------

/**
 * Builds the board for one variant: `strong` lines are ring boundaries (the
 * end of each year's latewood), `soft` lines are where latewood starts.
 */
function buildBoard(name, overrides = {}) {
  const p = { ...VARIANTS[name], ...overrides };
  randomSeed(p.seed);
  noiseSeed(p.seed);
  const tree = growRings(p);
  const field = boardField(p, tree);
  const grid = sampleGrid(p, field);
  let lo = Infinity;
  let hi = -Infinity;
  for (const a of grid.A) [lo, hi] = [Math.min(lo, a), Math.max(hi, a)];
  const strong = [];
  const soft = [];
  const knotLines = [];
  const outsideKnot = (pt) => {
    if (p.cut !== 'knot') return true;
    return Math.hypot((pt[0] - p.knot.u * p.w) / p.knot.ru, (pt[1] - p.knot.v * p.h) / p.knot.rv) > 1.08;
  };
  // Lines that pass through the knot are cut where the branch is.
  const clip = (line) => {
    const parts = [];
    let cur = [];
    for (const pt of line) {
      if (outsideKnot(pt)) cur.push(pt);
      else if (cur.length) {
        parts.push(cur);
        cur = [];
      }
    }
    if (cur.length) parts.push(cur);
    return parts.filter((l) => l.length > 2);
  };
  for (let k = Math.max(1, Math.floor(lo)); k <= Math.ceil(hi); k++) {
    for (const l of contour(grid, k)) strong.push(...clip(l));
    const late = k - (tree.LF[k - 1] ?? p.latewood);
    if (late > lo) for (const l of contour(grid, late)) soft.push(...clip(l));
  }
  if (p.cut === 'knot') {
    const { u, v, ru, rv, rings } = p.knot;
    // The branch's own rings: ellipses that tighten toward its pith, each one
    // nudged by noise so the knot reads as grown, not drawn with a compass.
    for (let n = 1; n <= rings; n++) {
      const f = n / rings;
      const line = [];
      for (let s = 0; s <= 96; s++) {
        const a = (s / 96) * Math.PI * 2;
        const wob = 1 + 0.07 * (noise(Math.cos(a) * 0.9 + 11, Math.sin(a) * 0.9 + 5, n * 0.4) - 0.5) * 2;
        line.push([u * p.w + Math.cos(a) * ru * f * wob, v * p.h + Math.sin(a) * rv * f * wob]);
      }
      knotLines.push(line);
    }
  }
  const tol = 0.12;
  return {
    params: p,
    strong: strong.map((l) => simplify(chaikin(l), tol)),
    soft: soft.map((l) => simplify(chaikin(l), tol)),
    knot: knotLines.map((l) => simplify(l, tol)),
  };
}

const STYLE = {
  strong: { opacity: 0.9, width: 1 },
  soft: { opacity: 0.5, width: 0.75 },
  knot: { opacity: 0.9, width: 1 },
};

function pathData(lines) {
  return lines
    .map((l) => `M${l.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`)
    .join('');
}

/** The colour-free master SVG for a board. */
function boardSVG(board) {
  const { w, h } = board.params;
  const groups = ['soft', 'strong', 'knot']
    .filter((k) => board[k].length)
    .map((k) => `<path vector-effect="non-scaling-stroke" stroke-opacity="${STYLE[k].opacity}" stroke-width="${STYLE[k].width}" d="${pathData(board[k])}"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${groups}</svg>`;
}

/** Draws a board on the p5 canvas in one colour (the viewer's preview). */
function drawBoard(board, ink) {
  clear();
  noFill();
  for (const k of ['soft', 'strong', 'knot']) {
    const c = color(ink);
    c.setAlpha(255 * STYLE[k].opacity);
    stroke(c);
    strokeWeight(STYLE[k].width);
    for (const l of board[k]) {
      beginShape();
      for (const [x, y] of l) vertex(x, y);
      endShape();
    }
  }
}

if (typeof window !== 'undefined') Object.assign(window, { VARIANTS, buildBoard, boardSVG, drawBoard });
```
