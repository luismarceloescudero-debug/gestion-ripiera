// Deja a la app importar la logica compartida de ../core (topes por ejes, etc.).
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '..', 'core')];

module.exports = config;
