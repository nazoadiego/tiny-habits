import globals from 'globals'
import svelteConfig from './svelte.config.js'
import js from '@eslint/js'
import svelte from 'eslint-plugin-svelte'
import ts from 'typescript-eslint'
import eslintPluginUnicorn from 'eslint-plugin-unicorn'
import { defineConfig, globalIgnores } from 'eslint/config'
import stylistic from '@stylistic/eslint-plugin'
import jsdoc from 'eslint-plugin-jsdoc'

export default defineConfig(

	globalIgnores(['main.js', 'version-bump.mjs', 'esbuild.config.mjs', './coverage']),
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs.recommended,
	jsdoc.configs['flat/recommended-typescript'],
	jsdoc.configs['flat/stylistic-typescript'],
	eslintPluginUnicorn.configs.recommended,
	{
		plugins: {
			'@stylistic': stylistic,
			jsdoc
		},
		languageOptions: {
			globals: { ...globals.browser, ...globals.node }
		},
		rules: {
			/*
			 typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			 see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			*/
			'no-undef': 'off',

			'array-bracket-newline': ['error', 'consistent'],
			'block-spacing': ['error', 'always'],
			'comma-dangle': ['error', 'never'],
			'brace-style': ['error', 'stroustrup', { allowSingleLine: true }],
			'comma-spacing': ['error', { before: false, after: true }],
			'arrow-spacing': ['error', { before: true, after: true }],
			'max-statements-per-line': ['error', { max: 1 }],
			'no-mixed-operators': 'error',

			// Stylistic, source: https://eslint.style/
			'@stylistic/indent': ['error', 'tab'],
			'@stylistic/no-mixed-spaces-and-tabs': ['error', 'smart-tabs'],
			'@stylistic/no-trailing-spaces': 'error',
			'object-curly-newline': ['error', { consistent: true }],
			'object-curly-spacing': ['error', 'always'],
			'@stylistic/eol-last': ['error', 'always'],
			'@stylistic/function-call-argument-newline': ['error', 'consistent'],
			'@stylistic/multiline-comment-style': ['error', 'bare-block'],
			'@stylistic/spaced-comment': ['error', 'always', { block: { balanced: true } }],
			'@stylistic/quotes': ['error', 'single'],
			'@stylistic/semi': ['error', 'never'],
			'@stylistic/quote-props': ['error', 'as-needed'],


			// JSDoc
			'jsdoc/require-jsdoc': 'off',
			'jsdoc/require-param': 'off',
			'jsdoc/require-returns': 'off',
			'jsdoc/require-asterisk-prefix': ['error', 'never'],
			'jsdoc/check-alignment': 'off',

			// Linting
			'unicorn/filename-case': 'off',
			'unicorn/no-empty-file': 'warn',
			'unicorn/switch-case-braces': ['error', 'avoid'],
			'unicorn/no-useless-undefined': 'off',
			'unicorn/name-replacements': [
				'error',
				{
					replacements: {
						props: {
							properties: false
						}
					}
				}
			],

			/*
			 Rules added since unicorn 65 that are turned off on purpose:
			 - The two comment-style rules fight the jsdoc plugin and our single-line JSDoc comments.
			 - consistent-boolean-name would rename parameters that are part of the component and platform APIs.
			 - consistent-class-member-order and prefer-simple-condition-first would only reshuffle code.
			 */
			'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
			'unicorn/single-line-block-comment-style': 'off',
			'unicorn/consistent-boolean-name': 'off',
			'unicorn/consistent-class-member-order': 'off',
			'unicorn/prefer-simple-condition-first': 'off',

			/*
			 Also off, because they would change behavior or fight the platforms we run on:
			 - Iterator helpers are not available on every Obsidian runtime (mobile WebViews), so keep arrays.
			 - localStorage and the DOM return null.
			 - no-computed-property-existence-check is off for now although it finds a real bug: `in` also matches inherited keys,
			   so Entry accepts a status such as `constructor`. Turn the rule back on together with that fix.
			 - Static methods name their class on purpose, so they keep working when detached.
			 */
			'unicorn/prefer-iterator-helpers': 'off',
			'unicorn/prefer-iterator-to-array': 'off',
			'unicorn/no-null': 'off',
			'unicorn/no-computed-property-existence-check': 'off',
			'unicorn/class-reference-in-static-methods': 'off'
		}
	},
	{
		// Obsidian sits behind the Platform interface (platform/Platform.ts); only its implementation and the plugin entry point may import it.
		ignores: ['platform/obsidian/**', 'main.ts'],
		rules: {
			'no-restricted-imports': ['error', {
				paths: [{
					name: 'obsidian',
					message: 'Depend on the Platform interface (platform/Platform.ts) instead. Obsidian APIs belong in platform/obsidian/.'
				}]
			}]
		}
	},
	{
		files: [
			'**/*.svelte'
		],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser,
				svelteConfig
			}
		},
		rules: {
			'svelte/indent': ['error', {
				indent: 'tab',
				alignAttributesVertically: true
			}],

			// Component state is plain `let` variables that event handlers assign to; that is how Svelte 5 runes work.
			'unicorn/no-top-level-assignment-in-function': 'off'
		}
	})
