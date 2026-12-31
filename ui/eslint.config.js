// @ts-check

import eslint from '@eslint/js'
import tseslint from 'typescript-eslint'
import eslintPluginReactHooks from 'eslint-plugin-react-hooks'

export default tseslint.config(
    {
        files: ['**/*.{ts,tsx}'],
        ignores: ['dist'],
        plugins: {
            'react-hooks': eslintPluginReactHooks,
        },
        rules: {
            ...eslintPluginReactHooks.configs.recommended.rules,
            // The React Compiler immutability checks reject Preact's event-time
            // ref mutations, which are used for imperative UI state here.
            'react-hooks/immutability': 'off',
            // ...eslintPluginReact.configs.recommended.rules,
            '@typescript-eslint/no-unused-vars': [
                'error',
                {
                    args: 'all',
                    argsIgnorePattern: '^_',
                    caughtErrors: 'all',
                    caughtErrorsIgnorePattern: '^_',
                    destructuredArrayIgnorePattern: '^_',
                    varsIgnorePattern: '^_|^h$|^Fragment$',
                    ignoreRestSiblings: true,
                },
            ],
        },
        languageOptions: {
            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
            },
        },
    },
    eslint.configs.recommended,
    ...tseslint.configs.recommended,
)
