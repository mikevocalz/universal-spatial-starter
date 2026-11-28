#!/usr/bin/env python3
# Usage: python3 -I bundle-compare.py <before report.json> <after report.json>  -> markdown tables
import json, sys
b, a = (json.load(open(x)) for x in sys.argv[1:3])
f = lambda n: f'{n:,}'
d = lambda x, y: ('0' if x == y else f'{y - x:+,}')
print('| Route | Gzip before | Gzip after | Change | Raw before | Raw after | Change |')
print('| --- | ---: | ---: | ---: | ---: | ---: | ---: |')
for r in b['web']:
    x, y = b['web'][r], a['web'][r]
    print(f"| `{r}` | {f(x['gzip'])} | {f(y['gzip'])} | {d(x['gzip'], y['gzip'])} | {f(x['raw'])} | {f(y['raw'])} | {d(x['raw'], y['raw'])} |")
print()
print('| Platform | Metric | Before | After | Change |')
print('| --- | --- | ---: | ---: | ---: |')
for p in ('ios', 'android'):
    for k, lab in (('js', 'Minified JS'), ('hbc', 'Hermes .hbc')):
        x, y = b['native'][p][k], a['native'][p][k]
        print(f'| {p} | {lab} | {f(x)} | {f(y)} | {d(x, y)} |')
print()
print('Probes after:', json.dumps(a['probes']))
print('Probes same as before:', a['probes'] == b['probes'])
print()
print('| Protected check | Target | Before | After |')
print('| --- | --- | ---: | ---: |')
for k, v in a['protected'].items():
    for t, n in v.items():
        n0 = b['protected'].get(k, {}).get(t, '-')
        print(f'| {k} | {t} | {n0} | {n} |')
