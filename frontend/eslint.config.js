const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    ignores: ['dist/*', '.expo/*', 'expo-env.d.ts'],
  },
  {
    rules: {
      // Falsely warns on idiomatic `axios.create(...)` and `i18n.use(...)`.
      'import/no-named-as-default-member': 'off',
    },
  },
]);
