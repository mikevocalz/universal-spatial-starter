// Checks graph regeneration only; no SDK build, binary downloads, or CI job.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../apps/mobile/", import.meta.url));
const fromApp = createRequire(path.join(app, "package.json"));
const fromExpo = createRequire(fromApp.resolve("expo/package.json"));
const expo = fromExpo.resolve("expo-modules-autolinking/bin/expo-modules-autolinking.js");
const rn = path.dirname(fromApp.resolve("react-native/package.json"));
const run = (script, args, cwd = app) => execFileSync(process.execPath, [script, ...args], { cwd, encoding: "utf8" });
const resolved = JSON.parse(run(expo, ["react-native-config", "--platform", "ios", "--json"]));
assert.ok(!resolved.dependencies["@reactvision/react-viro"], "Viro must not be linked by both npm and the local adapter");

const dirs = new Map([["react-native-skia", "ReactNativeSkia"], ["react-native-webgpu", "ReactNativeWebGPU"]]);
const deps = Object.fromEntries([...dirs].map(([name]) => {
  const dep = resolved.dependencies[name];
  assert.ok(dep?.platforms?.ios, name + " must remain in the real iOS autolinking graph");
  return [name, dep];
}));
const fixture = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "atelier-spm-graphics-")));
try {
  const ios = path.join(fixture, "ios");
  const generated = path.join(ios, "build", "generated", "autolinking");
  const localPath = "ios/starter-spm/ViroAdapter";
  const config = path.join(fixture, "autolinking.json");
  fs.mkdirSync(ios);
  fs.mkdirSync(path.join(fixture, "node_modules"));
  for (const [name, dep] of Object.entries(deps)) {
    fs.symlinkSync(dep.root, path.join(fixture, "node_modules", name), "dir");
  }
  fs.writeFileSync(path.join(fixture, "package.json"), JSON.stringify({
    name: "atelier-spm-graphics-fixture",
    dependencies: Object.fromEntries([...dirs].map(([name]) => [name, "*"])),
    swiftpmConfig: { modules: [{ name: "ViroAdapter", path: localPath }] },
  }));
  const { stageViroSwiftPM } = fromApp("./plugins/withAtelierViroSwiftPM.js");
  assert.equal(stageViroSwiftPM(app, ios), path.join(fixture, localPath));

  const generate = (dependencies) => {
    fs.writeFileSync(config, JSON.stringify({ root: fixture, project: { ios: { sourceDir: ios } }, dependencies }));
    return run(path.join(rn, "scripts", "spm", "generate-spm-autolinking.js"), [
      "--app-root", ios, "--react-native-root", rn, "--autolinking-json", config,
    ], fixture);
  };
  const alias = (name) => path.join(generated, "libs", name);
  const inode = (name) => fs.lstatSync(alias(name)).ino;
  const manifest = () => fs.readFileSync(path.join(generated, "Package.swift"), "utf8");
  generate(deps);
  const names = [...dirs.values(), "ViroAdapter"];
  const firstManifest = manifest();
  const firstInodes = names.map(inode);
  for (const name of names) {
    assert.equal(firstManifest.split('.product(name: "' + name + '"').length - 1, 1, name + " must contribute exactly one product");
    assert.equal(firstManifest.split('.package(name: "' + name + '"').length - 1, 1, name + " must contribute exactly one package");
  }
  assert.equal(fs.realpathSync(alias("ViroAdapter")), path.join(fixture, localPath));
  const repeat = generate(deps);
  assert.doesNotMatch(repeat, /Removed stale libs\/(ReactNativeSkia|ReactNativeWebGPU|ViroAdapter)/);
  assert.deepEqual(names.map(inode), firstInodes, "build-time sync recreated an already-resolved SwiftPM package alias");
  assert.equal(manifest(), firstManifest);

  generate({ "react-native-skia": deps["react-native-skia"] });
  assert.equal(inode("ReactNativeSkia"), firstInodes[0]);
  assert.equal(inode("ViroAdapter"), firstInodes[2]);
  assert.ok(!fs.existsSync(alias("ReactNativeWebGPU")));
  assert.ok(!manifest().includes("ReactNativeWebGPU"));
  console.log("SwiftPM graphics graph: original Viro binaries, one product each, stable repeat aliases, stale alias removal passed.");
} finally {
  fs.rmSync(fixture, { recursive: true, force: true });
}
