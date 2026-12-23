module.exports = {
  presets: ['module:@react-native/babel-preset'],
  // The Worklets plugin must run last.
  plugins: [
    ['module:react-native-dotenv', {
      moduleName: '@env',
      path: '.env',
      safe: false,
      allowUndefined: true,
      verbose: false,
    }],
    'react-native-worklets/plugin',
  ],
};
