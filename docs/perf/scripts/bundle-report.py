#!/usr/bin/env python3
# Usage: python3 -I bundle-report.py <measure output dir>  -> JSON: route and native sizes, probe hits, protected-module string counts
import glob, gzip, json, os, re, sys, collections
A = sys.argv[1].rstrip('/')
out = {}
w = json.load(open(A + '/web-sizes.json'))
out['web'] = {r['route']: {'raw': r['raw'], 'gzip': r['gzip'], 'routeOnlyGzip': r['routeOnlyGzip']} for r in w['routes']}
out['webAllStatic'] = w['allStaticJs']

def one(pat):
    f = glob.glob(pat, recursive=True)
    assert len(f) == 1, (pat, f)
    return f[0]

nat = {}
for p in ('ios', 'android'):
    js = one(f'{A}/expo-{p}-js/_expo/static/js/{p}/*.js')
    hbc = one(f'{A}/expo-{p}-hbc/_expo/static/js/{p}/*.hbc')
    jb, hb = open(js, 'rb').read(), open(hbc, 'rb').read()
    nat[p] = {'js': len(jb), 'jsGzip': len(gzip.compress(jb, 9)), 'hbc': len(hb), 'hbcGzip': len(gzip.compress(hb, 9)),
              'jsFile': js, 'hbcFile': hbc}
out['native'] = {p: {k: v for k, v in d.items() if not k.endswith('File')} for p, d in nat.items()}

PROBE = re.compile(rb'TREESHAKE_PROBE_[A-Z_]*_[0-9a-f]{4}')
def probes(files):
    c = collections.Counter()
    for f in files:
        c.update(m.decode() for m in PROBE.findall(open(f, 'rb').read()))
    return dict(sorted(c.items()))
webfiles = [f for f in glob.glob(A + '/web-next-build/static/**/*', recursive=True) if os.path.isfile(f)]
srvfiles = [f for f in glob.glob(A + '/web-next-build/server/**/*', recursive=True) if os.path.isfile(f)]
out['probes'] = {'webClient': probes(webfiles), 'webServer': probes(srvfiles)}
for p, d in nat.items():
    out['probes'][p + 'Js'] = probes([d['jsFile']])
    out['probes'][p + 'Hbc'] = probes([d['hbcFile']])

# protected modules: distinctive strings, counted per target
checks = {
    'rn-globals-shim (EXPO_OS)': rb'EXPO_OS',
    'RivePanel.web wasm url': rb'/rive/rive\.wasm',
    'worklet hash markers': rb'__workletHash',
    'worklet code (headerHeight)': rb'headerHeight',
    'theme css token --color-surface-raised': rb'--color-surface-raised',
    'route game': rb'\./game\.tsx|/game',
    'registerImmersiveScene / VRQuestScene': rb'VRQuestScene',
}
def count(files, rx):
    r = re.compile(rx); return sum(len(r.findall(open(f, 'rb').read())) for f in files)
prot = {}
for name, rx in checks.items():
    prot[name] = {'webClient': count(webfiles, rx), 'webServer': count([f for f in srvfiles], rx)}
    for p, d in nat.items():
        prot[name][p + 'Js'] = count([d['jsFile']], rx)
out['protected'] = prot
print(json.dumps(out, indent=1))
