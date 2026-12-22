#!/usr/bin/env python3
"""Inventory npm dist-tags for every declaration and every registry lock entry.

No install or version changes are made. Dist-tags are fetched from npm, not
inferred from semver or pnpm outdated's wanted column. Transitive versions
are inventory, not blanket upgrade targets: their parent ranges still apply.
"""
import concurrent.futures
import datetime as dt
import glob
import json
import pathlib
import re
import subprocess
import sys
import time
import threading
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "npm-registry-audit"
OUT.mkdir(exist_ok=True)
REGISTRY = "https://registry.npmjs.org"
SEMVER = re.compile(r"^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?$")
PKG_KEY = re.compile(r"^(@[^/]+/[^@]+|[^@]+)@(.+)$")
KINDS = ("dependencies", "devDependencies", "optionalDependencies", "peerDependencies")
# Pace requests across workers. The dist-tags endpoint rate-limited the first
# full-graph audit; abbreviated packuments expose the same registry dist-tags.
RATE_LOCK = threading.Lock()
NEXT_REQUEST = 0.0


def pace_request():
    global NEXT_REQUEST
    with RATE_LOCK:
        delay = NEXT_REQUEST - time.monotonic()
        if delay > 0:
            time.sleep(delay)
        NEXT_REQUEST = time.monotonic() + 0.35


def read_yaml(path):
    # Ruby/Psych is present on the hosted Ubuntu runner. pnpm 12's lockfile
    # can contain two YAML documents, including the package-manager graph.
    return json.loads(subprocess.check_output(
        ["ruby", "-ryaml", "-rjson", "-e",
         "puts JSON.generate(YAML.load_stream(File.read(ARGV.fetch(0))))", str(path)],
        text=True))


def read_json(path):
    return json.loads(path.read_text())


def split_key(key):
    match = PKG_KEY.fullmatch(key)
    if not match:
        raise ValueError(f"Unrecognized package key: {key}")
    return match.groups()


def unpack_alias(name, spec):
    if spec.startswith("npm:"):
        return split_key(spec[4:])
    return name, spec


def version_only(version, target):
    version = str(version or "").split("(", 1)[0]
    if version.startswith(target + "@"):
        version = version[len(target) + 1:]
    return version or None


def origin(spec, resolved):
    for value in (str(spec or ""), str(resolved or "")):
        if value.startswith(("workspace:", "link:")):
            return "workspace"
        if value.startswith("file:"):
            return "vendored" if ".tgz" in value else "local-file"
        if value.startswith(("github:", "git+", "git:", "gitlab:", "bitbucket:",
                             "https://codeload.github.com/")):
            return "git"
        if value.startswith(("http:", "https:")):
            return "external-url"
    return "registry"


def request_json(url, accept="application/json"):
    for attempt in range(6):
        try:
            pace_request()
            req = urllib.request.Request(url, headers={
                "Accept": accept, "User-Agent": "universal-spatial-starter-registry-audit"})
            with urllib.request.urlopen(req, timeout=30) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return {"_error": "HTTP 404"}
            if error.code < 500 and error.code != 429:
                return {"_error": f"HTTP {error.code}"}
            failure = str(error)
            retry_after = error.headers.get("Retry-After", "")
            if error.code == 429:
                # Back off the entire pool, not just the worker that was limited.
                global NEXT_REQUEST
                wait = max(30, 2 ** attempt, int(retry_after) if retry_after.isdigit() else 0)
                with RATE_LOCK:
                    NEXT_REQUEST = max(NEXT_REQUEST, time.monotonic() + wait)
        except (OSError, ValueError) as error:
            failure = str(error)
        time.sleep(2 ** attempt)
    return {"_error": failure}


def packument(name, full=False):
    url = REGISTRY + "/" + urllib.parse.quote(name, safe="")
    accept = "application/json" if full else "application/vnd.npm.install-v1+json"
    return request_json(url, accept)


def dist_tags(name):
    doc = packument(name)
    if "_error" in doc:
        return {"_error": doc["_error"]}
    return doc.get("dist-tags", {})


def latest_metadata(name):
    doc = packument(name, full=True)
    fresh = doc.get("dist-tags", {})
    latest = fresh.get("latest")
    return {"published": doc.get("time", {}).get(latest),
            "error": doc.get("_error") or ("missing latest publication time" if not doc.get("time", {}).get(latest) else None),
            "peerDependencies": doc.get("versions", {}).get(latest, {}).get("peerDependencies", {}),
            "distTags": fresh,
            "tagPublicationTimes": {tag: doc.get("time", {}).get(version) for tag, version in fresh.items()}}


workspace = read_yaml(ROOT / "pnpm-workspace.yaml")[0]
documents = read_yaml(ROOT / "pnpm-lock.yaml")
lock = next(doc for doc in documents if "catalogs" in doc)
catalogs = {"default": workspace.get("catalog", {}), **workspace.get("catalogs", {})}
resolved_catalogs = lock.get("catalogs", {})
rows = []
errors = []


def declaration(source, name, spec, resolved=None, peer=False, patched=False):
    spec = str(spec)
    target, actual = unpack_alias(name, spec)
    version = version_only(resolved, target)
    if version is None and SEMVER.fullmatch(actual):
        version = actual
    row = {"source": source, "name": name, "npmName": target, "declared": spec,
           "resolved": version, "origin": origin(actual, resolved),
           "peerRange": peer, "patched": patched, "alias": target != name}
    rows.append(row)
    return row


manifest_paths = {ROOT / "package.json"}
for pattern in workspace["packages"]:
    if pattern.startswith("!"):
        raise ValueError("Workspace exclusion needs explicit audit support: " + pattern)
    manifest_paths.update(pathlib.Path(p) for p in glob.glob(str(ROOT / pattern / "package.json")))
importers = lock["importers"]
manifest_importers = {str(path.parent.relative_to(ROOT)) for path in manifest_paths}
if manifest_importers != set(importers):
    errors.append({"manifestLockImporterMismatch": {
        "manifestOnly": sorted(manifest_importers - set(importers)),
        "lockOnly": sorted(set(importers) - manifest_importers)}})

for path in sorted(manifest_paths):
    importer = str(path.parent.relative_to(ROOT))
    manifest = read_json(path)
    for kind in KINDS:
        for name, spec in manifest.get(kind, {}).items():
            effective = spec
            if spec.startswith("catalog:"):
                effective = catalogs[spec[8:] or "default"][name]
            locked = importers.get(importer, {}).get(kind, {}).get(name, {})
            if kind == "peerDependencies":
                # Peers are consumer ranges, not direct install pins.
                declaration(f"{importer}/package.json:{kind}", name, effective, peer=True)
                continue
            if not locked:
                errors.append({"missingLockDeclaration": [importer, kind, name]})
            declaration(f"{importer}/package.json:{kind}", name, effective,
                        locked.get("version"), patched="patch_hash=" in locked.get("version", ""))
            rows[-1]["manifestSpecifier"] = spec

for catalog, entries in catalogs.items():
    for name, spec in entries.items():
        locked = resolved_catalogs.get(catalog, {}).get(name, {})
        declaration(f"catalog:{catalog}", name, spec, locked.get("version"))
        rows[-1]["catalogUsed"] = bool(locked)

for selector, spec in workspace.get("overrides", {}).items():
    name = selector.rsplit(">", 1)[-1]
    if PKG_KEY.fullmatch(name):
        name, _ = split_key(name)
    effective = catalogs["default"][name] if spec == "catalog:" else spec
    declaration(f"override:{selector}", name, effective, lock.get("overrides", {}).get(selector))

patched_locations = set()
for key, patch in workspace.get("patchedDependencies", {}).items():
    patch_hash = lock.get("patchedDependencies", {}).get(key)
    if PKG_KEY.fullmatch(key):
        targets = {split_key(key)}
    else:
        # pnpm accepts name-only patches, including for vendored packages.
        # Derive the source from the snapshots pinning this exact patch hash.
        targets = set()
        for snapshot in lock.get("snapshots", {}):
            location, _, qualifiers = snapshot.partition("(")
            if patch_hash and qualifiers.startswith(f"patch_hash={patch_hash})"):
                name, version = split_key(location)
                if name == key and location in lock.get("packages", {}):
                    targets.add((name, version))
                    patched_locations.add(location)
        if not targets:
            errors.append({"missingPatchedSnapshot": key})
    for name, version in sorted(targets):
        declaration(f"patch:{patch}", name, version, version, patched=True)
        rows[-1]["patchHash"] = patch_hash

manager = read_json(ROOT / "package.json")["packageManager"]
name, version = split_key(manager)
manager_lock = next((doc for doc in documents if doc is not lock), {})
manager_entry = manager_lock.get("importers", {}).get(".", {}).get("packageManagerDependencies", {}).get(name, {})
declaration("packageManager", name, version, manager_entry.get("version"))
if manager_entry.get("version") != version:
    errors.append({"packageManagerLockMismatch": [version, manager_entry]})

graph = []
for index, doc in enumerate(documents):
    for key, metadata in doc.get("packages", {}).items():
        name, version = split_key(key)
        resolution = metadata.get("resolution", {})
        source = origin(version, resolution.get("tarball"))
        graph.append({"document": index, "key": key, "npmName": name,
                      "resolved": version, "origin": source,
                      "integrity": resolution.get("integrity"),
                      "peerDependencies": metadata.get("peerDependencies", {}),
                      "patched": key in lock.get("patchedDependencies", {}) or key in patched_locations})

names = sorted({r["npmName"] for r in rows + graph if r["origin"] == "registry"})
direct_names = sorted({r["npmName"] for r in rows if r["origin"] == "registry"})
transitive_names = sorted(set(names) - set(direct_names))
# Fetch direct package metadata first so release-age and peer evidence is
# available even before traversing the complete transitive graph.
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    metadata = dict(zip(direct_names, pool.map(latest_metadata, direct_names)))
tags = {n: m["distTags"] if not m["error"] else {"_error": m["error"]} for n, m in metadata.items()}
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    tags.update(zip(transitive_names, pool.map(dist_tags, transitive_names)))

direct_differences = set()
for row in rows + graph:
    if row["origin"] != "registry":
        row["status"] = row["origin"]
        continue
    name = row["npmName"]
    available = tags[name]
    row["distTags"] = available
    if "_error" in available:
        row["status"] = "registry-error"
    elif not available.get("latest"):
        row["status"] = "no-latest-tag"
    elif row.get("peerRange"):
        row["status"] = "peer-range"
    elif row["resolved"] == available["latest"]:
        row["status"] = "latest"
    elif row["resolved"] in available.values():
        row["status"] = "other-dist-tag"
    elif row["resolved"] and "-" in row["resolved"]:
        row["status"] = "pinned-prerelease"
    else:
        row["status"] = "different-from-latest"
    if "source" in row and row["status"] not in ("latest", "peer-range"):
        direct_differences.add(name)

direct_metadata = {n: metadata[n] for n in sorted(direct_differences)}

report = {
    "checkedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
    "head": subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip(),
    "manifestCount": len(manifest_paths), "declarationCount": len(rows),
    "lockEntryCount": len(graph), "registryPackageCount": len(names),
    "declarations": rows, "resolvedGraph": graph, "directDifferenceMetadata": direct_metadata,
    "structuralErrors": errors,
    "registryErrors": {n: v for n, v in tags.items() if "_error" in v or not v.get("latest")},
}
(OUT / "registry-audit.json").write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps({k: report[k] for k in ("checkedAt", "head", "manifestCount", "declarationCount", "lockEntryCount", "registryPackageCount", "structuralErrors", "registryErrors")}, indent=2))
for name in sorted(direct_differences):
    matching = [r for r in rows if r["npmName"] == name and r["status"] not in ("latest", "peer-range")]
    print(json.dumps({"name": name, "resolved": sorted({str(r["resolved"]) for r in matching}),
                      "status": sorted({r["status"] for r in matching}),
                      "tags": tags[name], "metadata": direct_metadata[name]}))
# A freshness difference is not automatically a build incompatibility or
# an approved hold. Review the full list against DEPENDENCIES-HELD.md.
# Coverage gaps or failed registry requests must not be marked successful.
if errors or report["registryErrors"] or any(m["error"] for m in direct_metadata.values()):
    sys.exit(1)
