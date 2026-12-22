import js from '@eslint/js';
import globals from 'globals';

export default [
    js.configs.recommended,
    {
        rules: { curly: 'error', eqeqeq: 'error', 'prefer-const': 'error' },
    },
    {
        files: ['public/**/*.js'],
        languageOptions: { globals: globals.browser },
    },
    {
        ignores: ['public/**'],
        languageOptions: { globals: globals.node },
    },
];
