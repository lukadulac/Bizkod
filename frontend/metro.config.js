const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// inlineRem: 16 makes rem-based sizes (used by React Native Reusables) match the web.
module.exports = withNativeWind(config, { input: './src/global.css', inlineRem: 16 });
