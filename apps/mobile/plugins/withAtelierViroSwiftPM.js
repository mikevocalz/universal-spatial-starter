'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const version = '3.3.0-moyo.3';
const marker = '.atelier-viro-swiftpm-generated';
const archives = [
  ['ios/dist/lib/ViroReact.xcframework', 'ViroReact.xcframework',
    '36f40e24e0b22c348c8f6085c13434912ee3bed7e3191578b281261612c8c318'],
  ['ios/dist/ViroRenderer/ViroKit.xcframework', 'ViroKit.xcframework',
    'e57c9b65953a976cc0e872bbd7b8f179a1c9d0f8a0ad5c2df49e34fff027125c'],
];
const privacyDigest = 'b529bc4a2934739a5198c7c0e3b0eabaf23bc079ee321e2ad5c407395566bb2a';
const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

function archiveDigest(root) {
  const records = [];
  function walk(base) {
    const entries = fs.readdirSync(path.join(root, base), { withFileTypes: true })
      .sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    for (const entry of entries) {
      const rel = base ? `${base}/${entry.name}` : entry.name;
      const full = path.join(root, rel);
      if (entry.isSymbolicLink()) {
        const link = fs.readlinkSync(full);
        const resolved = path.relative(root, path.resolve(path.dirname(full), link));
        if (path.isAbsolute(link) || resolved === '..' || resolved.startsWith(`..${path.sep}`)) {
          throw new Error(`Viro SwiftPM archive symlink escapes the package: ${rel}`);
        }
        records.push([rel, 'symlink', link]);
      } else if (entry.isDirectory()) {
        records.push([rel, 'directory']);
        walk(rel);
      } else if (entry.isFile()) {
        records.push([rel, 'file', sha256(fs.readFileSync(full))]);
      } else {
        throw new Error(`Unexpected Viro SwiftPM archive entry: ${rel}`);
      }
    }
  }
  walk('');
  return sha256(JSON.stringify(records));
}

function stageViroSwiftPM(projectRoot, iosRoot) {
  const manifestPath = require.resolve('@reactvision/react-viro/package.json', { paths: [projectRoot] });
  const packageRoot = path.dirname(manifestPath);
  const packageInfo = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (packageInfo.name !== '@reactvision/react-viro' || packageInfo.version !== version) {
    throw new Error(`The Viro SwiftPM adapter requires pinned @reactvision/react-viro@${version}.`);
  }
  const privacy = path.join(packageRoot, 'ios', 'PrivacyInfo.xcprivacy');
  if (sha256(fs.readFileSync(privacy)) !== privacyDigest) {
    throw new Error('Viro SwiftPM privacy manifest differs from the pinned distribution.');
  }
  for (const [relative, , digest] of archives) {
    if (archiveDigest(path.join(packageRoot, relative)) !== digest) {
      throw new Error(`Viro SwiftPM archive differs from the pinned distribution: ${relative}`);
    }
  }

  const parent = path.join(iosRoot, 'starter-spm');
  const target = path.join(parent, 'ViroAdapter');
  fs.mkdirSync(parent, { recursive: true });
  const owned = () => {
    try {
      return fs.lstatSync(target).isDirectory() &&
        fs.readFileSync(path.join(target, marker), 'utf8') === version + '\n';
    } catch {
      return false;
    }
  };
  // lstat catches even a dangling link; this path is never allowed to point
  // outside the generated package directory.
  function targetExists() {
    try { fs.lstatSync(target); return true; } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
  }
  if (targetExists() && !owned()) {
    throw new Error('Viro SwiftPM staging refuses to replace an unowned ViroAdapter directory.');
  }
  const temporary = fs.mkdtempSync(path.join(parent, '.ViroAdapter-'));
  try {
    const template = path.join(__dirname, 'viro-swiftpm');
    fs.mkdirSync(path.join(temporary, 'Artifacts'));
    fs.mkdirSync(path.join(temporary, 'Sources'));
    fs.copyFileSync(path.join(template, 'Package.swift'), path.join(temporary, 'Package.swift'));
    fs.copyFileSync(path.join(template, 'Sources', 'ViroAdapter.swift'), path.join(temporary, 'Sources', 'ViroAdapter.swift'));
    fs.copyFileSync(privacy, path.join(temporary, 'Sources', 'PrivacyInfo.xcprivacy'));
    for (const [relative, name, digest] of archives) {
      const copy = path.join(temporary, 'Artifacts', name);
      fs.cpSync(path.join(packageRoot, relative), copy, { recursive: true, verbatimSymlinks: true });
      if (archiveDigest(copy) !== digest) throw new Error(`Viro SwiftPM staged asset checksum mismatch: ${name}`);
    }
    fs.writeFileSync(path.join(temporary, marker), version + '\n');
    if (targetExists()) {
      if (!owned()) throw new Error('Viro SwiftPM staging found an unowned ViroAdapter directory.');
      fs.rmSync(target, { recursive: true });
    }
    fs.renameSync(temporary, target);
    return target;
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

module.exports = function withAtelierViroSwiftPM(config) {
  const { withDangerousMod } = require('expo/config-plugins');
  return withDangerousMod(config, ['ios', (config) => {
    const { projectRoot, platformProjectRoot } = config.modRequest;
    stageViroSwiftPM(projectRoot, platformProjectRoot);
    return config;
  }]);
};
module.exports.stageViroSwiftPM = stageViroSwiftPM;
