const { withAppBuildGradle } = require('expo/config-plugins');

// CMake hashes long object paths before Windows Ninja's 260-character limit is reached.
module.exports = function withShortCmakePaths(config) {
  return withAppBuildGradle(config, (mod) => {
    const marker = '// UpMark Windows native object path limit';
    if (mod.modResults.contents.includes(marker)) {
      mod.modResults.contents = mod.modResults.contents.replace(/-DCMAKE_OBJECT_PATH_MAX=\d+/g, '-DCMAKE_OBJECT_PATH_MAX=240');
    }
    if (!mod.modResults.contents.includes(marker)) {
      mod.modResults.contents += `\n${marker}\nandroid {\n    defaultConfig {\n        externalNativeBuild {\n            cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=240" }\n        }\n    }\n}\n`;
    }
    return mod;
  });
};
