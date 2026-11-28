#!/usr/bin/env python3
# Usage: python3 -I make-budgets.py <build dir> <basis text> > docs/perf/budgets.json
#
# Writes the budget file check-budgets.py reads: each measured size plus 3%
# (brief, Phase 6), rounded down to a whole byte. <build dir> has the same
# layout check-budgets.py expects. <basis text> names the commit measured.
import glob, gzip, json, os, sys

A, basis = sys.argv[1].rstrip('/'), sys.argv[2]
plus = lambda n: int(n * 1.03)
web = json.load(open(f'{A}/web-sizes.json'))
out = {
    'basis': basis,
    'rule': 'measured bytes + 3%, rounded down; a route missing here is checked against the median route budget',
    'measured': {'web': {r['route']: r['gzip'] for r in web['routes']}, 'native': {}},
    'web': {'metric': 'first-load client JS, sum of gzip level 9 per chunk', 'routes': {}},
    'native': {},
}
for r in web['routes']:
    out['web']['routes'][r['route']] = plus(r['gzip'])
for p in ('ios', 'android'):
    (hbc,) = glob.glob(f'{A}/expo-{p}-hbc/_expo/static/js/{p}/*.hbc')
    n = os.path.getsize(hbc)
    out['measured']['native'][p] = n
    out['native'][p] = {'metric': 'Hermes .hbc bytes from expo export', 'hbc': plus(n)}
sb = f'{A}/storybook-static'
if os.path.isdir(sb):
    total = sum(len(gzip.compress(open(f, 'rb').read(), 9)) for f in glob.glob(f'{sb}/**/*.js', recursive=True))
    out['measured']['storybook'] = total
    out['storybook'] = {'metric': 'every .js file in storybook-static, gzip level 9, summed', 'jsGzip': plus(total)}
print(json.dumps(out, indent=1))
