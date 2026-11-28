import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

/**
 * Checks that every Nitro V1 pod built through nitro_v1_cocoapods.rb compiles
 * every source file nitrogen generated for Apple.
 *
 * SwiftPM builds nitrogen/generated/apple/c++ as a whole directory, so a file
 * nitrogen adds there (the Fabric component of a HybridView,
 * c++/views/Hybrid<Name>Component.mm) is always compiled. The CocoaPods mirror
 * lists globs instead. A generated file no glob matches is never compiled:
 * nothing fails at build time, and at run time the view's +load never
 * registers its component, so Fabric renders it as
 * "UnimplementedView: native component '<ns>.<Name>' is not registered".
 *
 * The podspecs are evaluated with a stub Pod::Spec, so this runs without
 * CocoaPods (CI is Linux). It needs ruby and the installed node_modules.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appDir = join(root, 'apps/mobile');
const requireFromApp = createRequire(join(appDir, 'package.json'));

const COMPILE_UNIT = /\.(c|cc|cpp|m|mm|swift)$/;

const NITRO_V1_PODS = [
  '@rive-app/react-native',
  'react-native-nitro-image',
  'react-native-vision-camera',
  'react-native-vision-camera-resizer',
  'react-native-vision-camera-worklets',
  'react-native-fast-tflite',
];

// Evaluates the podspec with a Pod::Spec stub and prints source_files as JSON.
const RUBY_EVAL = String.raw`
require "json"
module Pod
  class Spec
    attr_reader :attributes_hash
    def initialize
      @attributes_hash = {}
      yield self if block_given?
    end
    def method_missing(name, *args, &block)
      key = name.to_s
      if key.end_with?("=")
        @attributes_hash[key.chomp("=")] = args.first
      end
      self
    end
    def respond_to_missing?(*) = true
    def dependency(*) = nil
  end
end
podspec = ARGV[0]
spec = Dir.chdir(File.dirname(podspec)) { eval(File.read(podspec), binding, podspec) }
puts JSON.generate(Array(spec.attributes_hash["source_files"]))
`;

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const scratch = mkdtempSync(join(tmpdir(), 'nitro-pod-sources-'));
const rubyFile = join(scratch, 'eval-podspec.rb');
writeFileSync(rubyFile, RUBY_EVAL);

const errors = [];
let checked = 0;
try {
  for (const name of NITRO_V1_PODS) {
    let pkgDir;
    try {
      pkgDir = dirname(requireFromApp.resolve(`${name}/package.json`));
    } catch {
      errors.push(`${name}: not installed in apps/mobile. Run pnpm install.`);
      continue;
    }
    if (!existsSync(join(pkgDir, 'nitro_v1_cocoapods.rb'))) {
      errors.push(`${name}: has no nitro_v1_cocoapods.rb. Is its patch applied?`);
      continue;
    }
    const podspec = readdirSync(pkgDir).find((f) => f.endsWith('.podspec'));
    // Run from a scratch dir: the helper writes module maps under ./build.
    const json = execFileSync('ruby', [rubyFile, join(pkgDir, podspec)], { cwd: scratch, encoding: 'utf8' });
    const globs = JSON.parse(json.trim().split('\n').pop());
    const globbed = JSON.parse(
      execFileSync(
        'ruby',
        ['-rjson', '-e', 'Dir.chdir(ARGV[0]) { puts JSON.generate(JSON.parse(ARGV[1]).flat_map { |g| Dir.glob(g) }) }', pkgDir, JSON.stringify(globs)],
        { encoding: 'utf8' },
      ),
    );
    const compiled = new Set(globbed);

    const generatedApple = join(pkgDir, 'nitrogen/generated/apple');
    const generatedShared = join(pkgDir, 'nitrogen/generated/shared/c++');
    const generated = [generatedApple, generatedShared]
      .filter(existsSync)
      .flatMap(walk)
      .filter((f) => COMPILE_UNIT.test(f))
      .map((f) => relative(pkgDir, f));

    const missing = generated.filter((f) => !compiled.has(f));
    for (const f of missing) {
      errors.push(`${name}: ${podspec} does not compile ${f}`);
    }
    checked += 1;
    console.log(`[verify-nitro-pod-sources] ${name}: ${generated.length} generated sources, ${missing.length} not compiled`);
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

if (errors.length > 0) {
  console.error(`[verify-nitro-pod-sources] ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`[verify-nitro-pod-sources] OK: ${checked} pods compile every generated Apple source.`);
