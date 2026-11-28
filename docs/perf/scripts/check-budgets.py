#!/usr/bin/env python3
# Usage: python3 -I check-budgets.py <budgets.json> <build dir> [--report <out.md>] [--json <out.json>]
#
# The CI size guard (tree-shaking Phase 6). <build dir> holds:
#   web-sizes.json                 from web-sizes.mjs
#   web-next-build/static/         the web client output of `next build`
#   expo-<platform>-hbc/           `expo export --platform <platform>` (Hermes bytecode)
#   expo-<platform>-js/            optional, `expo export --no-bytecode`
#   storybook-static/              optional, `storybook build`
#
# Fails (exit 1) when a measured size is over its budget, or when any
# TREESHAKE_PROBE_* literal is in a web client file or a native bundle.
# A route with no budget gets the median of the route budgets (brief, Phase 6).
import glob, gzip, json, os, re, statistics, sys

args = sys.argv[1:]
opt = {}
for flag in ('--report', '--json'):
    if flag in args:
        i = args.index(flag)
        opt[flag] = args[i + 1]
        del args[i:i + 2]
budget_file, A = args[0], args[1].rstrip('/')
budgets = json.load(open(budget_file))

rows, errors, notes = [], [], []
fmt = lambda n: f'{n:,}'


def check(target, metric, value, limit, source='budget'):
    over = value > limit
    rows.append({'target': target, 'metric': metric, 'value': value, 'budget': limit,
                 'headroom': limit - value, 'source': source, 'ok': not over})
    if over:
        errors.append(f'{target} {metric}: {fmt(value)} bytes is over the budget of {fmt(limit)} '
                      f'by {fmt(value - limit)} bytes ({(value - limit) / limit:+.2%}).')


def one(pattern):
    files = glob.glob(pattern)
    if len(files) != 1:
        errors.append(f'expected one file for {pattern}, found {len(files)}')
        return None
    return files[0]


# Web: first-load client JS gzip per route.
web = json.load(open(f'{A}/web-sizes.json'))
route_budgets = budgets['web']['routes']
median = int(statistics.median(route_budgets.values()))
seen = set()
for r in web['routes']:
    seen.add(r['route'])
    if r['route'] in route_budgets:
        check(f"web {r['route']}", 'first-load JS gzip', r['gzip'], route_budgets[r['route']])
    else:
        check(f"web {r['route']}", 'first-load JS gzip', r['gzip'], median, 'median (new route)')
        notes.append(f"Route {r['route']} has no budget; it was checked against the median route budget "
                     f"({fmt(median)}). Add it to docs/perf/budgets.json.")
for r in sorted(set(route_budgets) - seen):
    notes.append(f'Route {r} is in docs/perf/budgets.json but not in this build.')

# Native: Hermes bytecode bytes per platform.
native = {}
for p in ('ios', 'android'):
    hbc = one(f'{A}/expo-{p}-hbc/_expo/static/js/{p}/*.hbc')
    js = glob.glob(f'{A}/expo-{p}-js/_expo/static/js/{p}/*.js')
    native[p] = {'hbc': hbc, 'js': js[0] if len(js) == 1 else None}
    if hbc:
        check(p, 'Hermes .hbc bytes', os.path.getsize(hbc), budgets['native'][p]['hbc'])

# Storybook: gzip total of every emitted .js file, when built.
sb = f'{A}/storybook-static'
if os.path.isdir(sb) and 'storybook' in budgets:
    total = sum(len(gzip.compress(open(f, 'rb').read(), 9))
                for f in glob.glob(f'{sb}/**/*.js', recursive=True))
    check('storybook', 'all JS gzip', total, budgets['storybook']['jsGzip'])

# Probes. Hermes keeps string literals verbatim in the bytecode string table,
# so a byte search covers .hbc as well as .js.
PROBE = re.compile(rb'TREESHAKE_PROBE_[A-Z_]*_[0-9a-f]{4}')
OTHER = {'ios': b'_ANDROID_', 'android': b'_IOS_'}
probe_hits = {}


def scan(label, files):
    hits = {}
    for f in files:
        for m in PROBE.findall(open(f, 'rb').read()):
            hits.setdefault(m.decode(), set()).add(os.path.relpath(f, A))
    probe_hits[label] = {k: sorted(v) for k, v in sorted(hits.items())}
    for lit, where in sorted(hits.items()):
        errors.append(f'probe literal {lit} found in {label}: {", ".join(sorted(where))}. '
                      'An unused export is no longer being removed (docs/perf/BUNDLE-BASELINE.md, probes).')
    return hits


client = [f for f in glob.glob(f'{A}/web-next-build/static/**/*', recursive=True) if os.path.isfile(f)]
if not client:
    errors.append('no web client files under web-next-build/static')
scan('web client', client)
platform_rows = []
for p, d in native.items():
    files = [f for f in (d['hbc'], d['js']) if f]
    hits = scan(f'{p} bundle', files)
    # Platform shaking: the other platform's branch literal must be absent.
    other = sorted(k for k in hits if OTHER[p] in k.encode())
    platform_rows.append({'platform': p, 'files': [os.path.relpath(f, A) for f in files], 'otherPlatformLiterals': other})
    if other:
        errors.append(f'{p} bundle carries the other platform\'s probe literal(s) {", ".join(other)}: '
                      'Platform.OS branches are not being removed.')

# Report.
out = ['## Bundle size guard', '',
       f'Budgets: `docs/perf/budgets.json` ({budgets.get("basis", "")}).', '',
       '| Target | Metric | Measured | Budget | Headroom | |', '| --- | --- | ---: | ---: | ---: | --- |']
for r in rows:
    mark = 'ok' if r['ok'] else '**over**'
    src = '' if r['source'] == 'budget' else f" ({r['source']})"
    out.append(f"| {r['target']} | {r['metric']} | {fmt(r['value'])} | {fmt(r['budget'])}{src} | "
               f"{fmt(r['headroom'])} | {mark} |")
out += ['', '| Probe search | Literals found |', '| --- | --- |']
for label, hits in probe_hits.items():
    out.append(f'| {label} | {", ".join(hits) if hits else "none"} |')
out += ['', '| Platform check | Other platform\'s literal |', '| --- | --- |']
for r in platform_rows:
    out.append(f"| {r['platform']} ({', '.join(r['files'])}) | {', '.join(r['otherPlatformLiterals']) or 'absent'} |")
if notes:
    out += [''] + [f'- {n}' for n in notes]
if errors:
    out += ['', '### Failures', ''] + [f'- {e}' for e in errors]
else:
    out += ['', 'All sizes are within budget and no probe literal was found.']
text = '\n'.join(out) + '\n'
if '--report' in opt:
    open(opt['--report'], 'w').write(text)
if '--json' in opt:
    json.dump({'rows': rows, 'probes': probe_hits, 'platform': platform_rows, 'notes': notes, 'errors': errors},
              open(opt['--json'], 'w'), indent=1)
print(text)
for e in errors:
    print(f'::error title=Bundle size guard::{e}')
sys.exit(1 if errors else 0)
