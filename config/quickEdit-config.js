;(function() {
	const SCRIPT_URLS = {
		summaryButtons: '//ru.wikipedia.org/w/index.php?title=MediaWiki:Gadget-summaryButtons.js&action=raw&ctype=text/javascript',
		wikificator: '//ru.wikipedia.org/w/index.php?title=MediaWiki:Gadget-wikificator.js&action=raw&ctype=text/javascript',
		urlDecoder: '//ru.wikipedia.org/w/index.php?title=MediaWiki:Gadget-urldecoder.js&action=raw&ctype=text/javascript'
	};

	const loadedScripts = Object.create(null);

	function loadScriptOnce(url) {
		if (!loadedScripts[url]) {
			loadedScripts[url] = mw.loader.getScript(url).catch(function(error) {
				delete loadedScripts[url];
				mw.log.warn('[qe-config] Failed to load script:', url, error);
				return Promise.reject(error);
			});
		}
		return loadedScripts[url];
	}

	function isPrimaryModifierPressed(event) {
		return event.ctrlKey || event.metaKey;
	}

	function applySummaryButtons(summary) {
		summary.$input.attr('id', 'wpSummary');
		mw.loader.load(
			'//ru.wikipedia.org/w/index.php?title=MediaWiki:Gadget-summaryButtons.css&action=raw&ctype=text/css',
			'text/css'
		);

		loadScriptOnce(SCRIPT_URLS.summaryButtons)
			.then(function() {
				if (typeof window.initSummaryButtons === 'function') {
					window.initSummaryButtons('classic');
				}
			})
			.catch(function(error) {
				mw.log.warn('[qe-config] summaryButtons were not initialized:', error);
			});
	}

	function applyProveIt($input) {
		$input.attr('id', 'wpTextbox1');
		const $editForm = $input.closest('form');
		if (mw.hook) {
			mw.hook('wikipage.editform').fire($editForm);
		}

		if (window.ProveIt && typeof window.ProveIt.init === 'function') {
			window.ProveIt.init();
		}
	}

	function addToolbarTools($input) {
		const $wikiEditorUI = $input.closest('.wikiEditor-ui');
		const toolbarReady = $wikiEditorUI.length && $wikiEditorUI.find('.toolbar').length;
		if (!toolbarReady || typeof $input.wikiEditor !== 'function' || $input.data('qeToolbarToolsAdded')) {
			return;
		}

		const gadgetsTools = {
			wikificator: {
				label: 'Викификатор — автоматический обработчик текста (Ctrl+Alt+W)',
				type: 'button',
				icon: 'https://upload.wikimedia.org/wikipedia/commons/0/06/Wikify-toolbutton.png',
				action: {
					type: 'callback',
					execute() {
						if (typeof window.Wikify === 'function') {
							window.Wikify($input[0]);
						}
					}
				}
			}
		};

		if (mw.user.options && mw.user.options.get && mw.user.options.get('gadget-urldecoder')) {
			gadgetsTools.urlDecoder = {
				label: 'Раскодировать URL перед курсором или все URL в выделенном тексте',
				type: 'button',
				icon: 'https://upload.wikimedia.org/wikipedia/commons/0/01/Link_go_remake.png',
				action: {
					type: 'callback',
					execute() {
						if (typeof window.urlDecoderRun === 'function') {
							window.urlDecoderRun($input[0]);
						}
					}
				}
			};
		}

		$input.wikiEditor('addToToolbar', {
			section: 'main',
			groups: {
				gadgets: {
					tools: gadgetsTools
				}
			}
		});
		$wikiEditorUI.find('.group-gadgets').insertBefore($wikiEditorUI.find('.section-main .group-format'));
		$input.data('qeToolbarToolsAdded', true);

		$input.off('keydown.qe-config').on('keydown.qe-config', function(event) {
			if (isPrimaryModifierPressed(event) && !event.shiftKey && event.altKey && event.key.toLowerCase() === 'w') {
				if (typeof window.Wikify === 'function') {
					window.Wikify($input[0]);
				}
			}
		});
	}

	window.qeIntegrations = {
		applyExternalIntegrations(textarea, summary) {
			const $input = textarea && textarea.$input ? textarea.$input : null;
			if (!$input || !$input.length) {
				return;
			}

			mw.loader.using([ 'mediawiki.ui.button', 'mediawiki.util' ]).then(function() {
				applySummaryButtons(summary);
			});

			loadScriptOnce(SCRIPT_URLS.wikificator);
			loadScriptOnce(SCRIPT_URLS.urlDecoder);

			try {
				addToolbarTools($input);
				applyProveIt($input);
			} catch (error) {
				mw.log.error('[qe-config] Failed to apply integrations:', error);
			}
		},
		onEditorClose() {
			$('#proveit').remove();
		}
	};
})();
