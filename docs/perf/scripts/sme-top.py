# Usage: python3 -I sme-top.py sme.json -> totals, top 20 modules, top 20 packages
import json, re, sys
from collections import defaultdict
r = json.load(open(sys.argv[1]))["results"][0]
files = r["files"]
print(f"totalBytes={r['totalBytes']} mappedBytes={r['mappedBytes']} unmappedBytes={r.get('unmappedBytes')} eolBytes={r.get('eolBytes')} sourceMapCommentBytes={r.get('sourceMapCommentBytes')}")
def short(p): return re.sub(r"node_modules/\.pnpm/[^/]+/node_modules/", "node_modules/", p)
def pkg(p):
    p = short(p)
    m = list(re.finditer(r"node_modules/((?:@[^/]+/)?[^/]+)", p))
    if m: return m[-1].group(1)
    m = re.search(r"(?:^|/)(packages|apps)/([^/]+)/", p)
    return f"{m.group(1)}/{m.group(2)}" if m else p
mods = {short(k): v["size"] for k, v in files.items() if not k.startswith("[")}
pk = defaultdict(int)
for k, v in files.items():
    if k.startswith("["): continue
    pk[pkg(k)] += v["size"]
print("\nTOP 20 MODULES (minified bytes)")
for k, v in sorted(mods.items(), key=lambda kv: -kv[1])[:20]: print(f"{v}\t{k}")
print("\nTOP 20 PACKAGES (minified bytes)")
for k, v in sorted(pk.items(), key=lambda kv: -kv[1])[:20]: print(f"{v}\t{k}")
print("\nSPECIAL", {k: v["size"] for k, v in files.items() if k.startswith("[")})
