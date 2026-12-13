const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite on web ships a .wasm binary that Metro must treat as an asset.
config.resolver.assetExts.push('wasm');

module.exports = config;
