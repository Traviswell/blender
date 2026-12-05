import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'dev-dist/**/*',
      'node_modules/**/*',
      'extern/**/*',
      'rust-mobile/**/*',
    ],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
