module.exports = function (api) {
  api.cache(true);
  return {
    // babel-preset-expo (SDK 57) adds the react-native-worklets plugin automatically
    // when the package is installed; listing it again would run it twice.
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }]],
  };
};
