const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const config = getDefaultConfig(__dirname);
const previous = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(previous) ? previous : previous ? [previous] : []),
  /[\\/]\.migration[\\/].*/,
  /[\\/]\.gravitas[\\/].*/,
  /[\\/]android[\\/](?:.*[\\/])?(?:build|\.cxx|\.gradle)[\\/].*/,
];
module.exports = withNativeWind(config, { input: './src/theme/global.css' });
