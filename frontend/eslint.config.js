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
      // Lažno upozorava na idiomatske `axios.create(...)` i `i18n.use(...)`.
      'import/no-named-as-default-member': 'off',
    },
  },
]);
