const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite on web ships a .wasm binary that Metro must treat as an asset.
config.resolver.assetExts.push('wasm');

// website/ is a separate Vite project (download site) living in the same repo: keep Metro away from it.
config.resolver.blockList = [].concat(config.resolver.blockList ?? [], [/[\\/]website[\\/].*/]);

module.exports = config;
