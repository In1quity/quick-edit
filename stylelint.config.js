export default {
	extends: [ 'stylelint-config-standard' ],
	rules: {
		'selector-class-pattern': null,
		'selector-id-pattern': null,
		// Wikimedia Codex tokens use `--token--modifier` (not strict kebab-case)
		'custom-property-pattern': null,
		// `monospace, monospace` is an intentional font-stack trick
		'font-family-no-duplicate-names': null,
		// Keep chained `:not()` for older browser support
		'selector-not-notation': 'simple'
	}
};

