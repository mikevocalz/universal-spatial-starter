const { withAppDelegate } = require('expo/config-plugins');

function addSwiftPMImports(contents) {
  const imports = ['Foundation', 'React_RCTAppDelegate', 'ReactAppDependencyProvider'];
  const missing = imports.filter(
    (name) => !new RegExp(`^(?:(?:internal|public) )?import ${name}\\s*$`, 'm').test(contents),
  );
  return missing.length ? `${missing.map((name) => `import ${name}\n`).join('')}${contents}` : contents;
}

module.exports = function withAtelierSwiftPMAppDelegate(config) {
  return withAppDelegate(config, (mod) => {
    if (mod.modResults.language !== 'swift') {
      throw new Error('The Atelier SwiftPM build requires a Swift AppDelegate.');
    }
    // Expo's public factory and the generated provider are owned by separate
    // SwiftPM modules, not the staged React umbrella.
    mod.modResults.contents = addSwiftPMImports(mod.modResults.contents);
    return mod;
  });
};
