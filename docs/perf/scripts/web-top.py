# Usage: python3 -I web-top.py graph.jsonl  -> top client modules and packages (unique output/source pairs)
import json, re, sys
from collections import defaultdict
seen = {}
for line in open(sys.argv[1]):
    d = json.loads(line)
    if d.get("type") != "part": continue
    f = d["filename"]
    if "/static/" not in f or not f.endswith(".js"): continue
    seen[(f, d["source_path"])] = (d["size"], d.get("compressed_size", 0))
mods = defaultdict(lambda: [0, 0]); pkgs = defaultdict(lambda: [0, 0])
def pkg(p):
    p = p.replace("[project]/", "")
    m = re.search(r"node_modules/(?!\.pnpm)((?:@[^/]+/)?[^/]+)/(?!.*node_modules/)", p)
    if m: return m.group(1)
    m = re.match(r"(packages|apps)/([^/]+)/", p)
    return f"{m.group(1)}/{m.group(2)}" if m else p
def short(p):
    p = p.replace("[project]/", "")
    return re.sub(r"node_modules/\.pnpm/[^/]+/node_modules/", "node_modules/", p)
for (f, s), (sz, cz) in seen.items():
    mods[short(s)][0] += sz; mods[short(s)][1] += cz
    pkgs[pkg(s)][0] += sz; pkgs[pkg(s)][1] += cz
tot = sum(v[0] for v in mods.values()); ctot = sum(v[1] for v in mods.values())
print(f"client JS parts: {len(seen)} unique module/chunk pairs, {tot} bytes, {ctot} compressed")
print("\nTOP 20 MODULES (bytes in client chunks, compressed)")
for k, v in sorted(mods.items(), key=lambda kv: -kv[1][0])[:20]: print(f"{v[0]}\t{v[1]}\t{k}")
print("\nTOP 20 PACKAGES")
for k, v in sorted(pkgs.items(), key=lambda kv: -kv[1][0])[:20]: print(f"{v[0]}\t{v[1]}\t{k}")
