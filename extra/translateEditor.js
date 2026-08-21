// WikiEditor Translate Integration
// Integrates WikiEditor and CodeMirror into Translate extension pages.

;(function() {
	'use strict';

	const SELECTORS = {
		translationTextarea: 'textarea.tux-textarea-translation',
		saveButton: '.tux-editor-save-button',
		skipButton: '.tux-editor-skip-button',
		summaryInput: '.tux-input-editsummary'
	};

	const DATA_KEYS = {
		initialized: 'qeTranslateInitialized',
		editorInstance: 'qeTranslateEditorInstance',
		wikificatorButtonAdded: 'qeTranslateWikificatorAdded',
		observerAttached: 'qeTranslateObserverAttached'
	};

	let wikificatorPromise;

	function isPrimaryModifierPressed(event) {
		return event.ctrlKey || event.metaKey;
	}

	function clickSaveButton() {
		const $button = $(SELECTORS.saveButton).filter(function() {
			const $element = $(this);
			return $element.is(':visible') && !$element.prop('disabled');
		}).first();

		if ($button.length) {
			$button.trigger('click');
		}
	}

	function initWikificator() {
		if (wikificatorPromise) {
			return wikificatorPromise;
		}

		wikificatorPromise = mw.loader
			.getScript('//ru.wikipedia.org/w/index.php?title=MediaWiki:Gadget-wikificator.js&action=raw&ctype=text/javascript')
			.then(function() {
				return true;
			})
			.catch(function(error) {
				mw.log.warn('[qe-translate] Failed to load Wikificator:', error);
				return false;
			});

		return wikificatorPromise;
	}

	function addWikificatorToolbarButton($textarea) {
		const $wikiEditorUI = $textarea.closest('.wikiEditor-ui');
		const toolbarReady = $wikiEditorUI.length && $wikiEditorUI.find('.toolbar').length;
		if (!toolbarReady || $textarea.data(DATA_KEYS.wikificatorButtonAdded)) {
			return;
		}

		$textarea.data(DATA_KEYS.wikificatorButtonAdded, true);

		$textarea.wikiEditor('addToToolbar', {
			section: 'main',
			groups: {
				gadgets: {
					tools: {
						wikificator: {
							label: 'Викификатор — автоматический обработчик текста (Ctrl+Alt+W)',
							type: 'button',
							icon: 'https://upload.wikimedia.org/wikipedia/commons/0/06/Wikify-toolbutton.png',
							action: {
								type: 'callback',
								execute() {
									if (typeof window.Wikify === 'function') {
										window.Wikify($textarea[0]);
									}
								}
							}
						}
					}
				}
			}
		});

		$wikiEditorUI.find('.group-gadgets').insertBefore($wikiEditorUI.find('.section-main .group-format'));
	}

	function applyKeyboardShortcuts($textarea, cmWe) {
		$textarea.off('keydown.qe-translate').on('keydown.qe-translate', function(event) {
			if (isPrimaryModifierPressed(event) && !event.shiftKey && !event.altKey && event.key === 'Enter') {
				event.preventDefault();
				clickSaveButton();
				return;
			}

			if (isPrimaryModifierPressed(event) && !event.shiftKey && event.altKey && event.key.toLowerCase() === 'w') {
				event.preventDefault();
				if (typeof window.Wikify === 'function') {
					window.Wikify($textarea[0]);
				}
				return;
			}

			if (!isPrimaryModifierPressed(event) && event.shiftKey && event.altKey && event.key.toLowerCase() === 'd') {
				event.preventDefault();
				$(SELECTORS.skipButton).trigger('click');
				return;
			}

			if (!isPrimaryModifierPressed(event) && event.shiftKey && event.altKey && event.key.toLowerCase() === 'b') {
				event.preventDefault();
				$(SELECTORS.summaryInput).trigger('focus');
			}
		});

		mw.loader.using([ 'ext.CodeMirror.lib' ]).then(function(require) {
			const cmLib = require('ext.CodeMirror.lib');
			if (!cmLib || !cmLib.keymap || !cmWe || !cmWe.view || typeof cmWe.view.applyExtension !== 'function') {
				return;
			}

			const saveKeymap = cmLib.keymap.of([
				{
					key: 'Ctrl-Enter',
					run() {
						clickSaveButton();
						return true;
					}
				},
				{
					key: 'Mod-Alt-w',
					run() {
						if (typeof window.Wikify === 'function') {
							window.Wikify($textarea[0]);
						}
						return true;
					}
				}
			]);
			cmWe.view.applyExtension(saveKeymap);
		});
	}

	function createCodeMirrorInstance($textarea, require) {
		const CodeMirrorWikiEditor = require('ext.CodeMirror.WikiEditor');
		const modeModule = require('ext.CodeMirror.mode.mediawiki');
		const mediawiki = modeModule.mediawiki || modeModule;
		if (typeof mediawiki !== 'function') {
			throw new Error('ext.CodeMirror.mode.mediawiki did not export a mode function');
		}

		const cmWe = new CodeMirrorWikiEditor($textarea[0], mediawiki());
		cmWe.mode = 'mediawiki';
		cmWe.initialize();
		return cmWe;
	}

	function destroyEditor($textarea) {
		const instance = $textarea.data(DATA_KEYS.editorInstance);
		if (!instance) {
			$textarea.removeData(DATA_KEYS.initialized);
			return;
		}

		if (instance.cmWe && typeof instance.cmWe.destroy === 'function') {
			try {
				instance.cmWe.destroy();
			} catch (error) {
				mw.log.warn('[qe-translate] Failed to destroy CodeMirror:', error);
			}
		}

		if (typeof $textarea.wikiEditor === 'function') {
			try {
				$textarea.wikiEditor('destroy');
			} catch (error) {
				mw.log.warn('[qe-translate] Failed to destroy WikiEditor:', error);
			}
		}

		$textarea.off('.qe-translate');
		$textarea.removeData(DATA_KEYS.editorInstance);
		$textarea.removeData(DATA_KEYS.wikificatorButtonAdded);
		$textarea.removeData(DATA_KEYS.initialized);
	}

	function initializeTextarea($textarea) {
		if (!$textarea.length || !$textarea.is(':visible') || $textarea.data(DATA_KEYS.initialized)) {
			return;
		}
		if (typeof mw === 'undefined' || !mw.loader || typeof mw.addWikiEditor !== 'function') {
			return;
		}

		$textarea.data(DATA_KEYS.initialized, true);

		mw.loader
			.using([ 'ext.wikiEditor', 'ext.CodeMirror.WikiEditor', 'ext.CodeMirror.mode.mediawiki', 'ext.CodeMirror.lib' ])
			.then(function(require) {
				mw.addWikiEditor($textarea);
				$textarea.wikiEditor({
					toolbar: {
						format: {},
						insert: {},
						advanced: {}
					}
				});

				const cmWe = createCodeMirrorInstance($textarea, require);
				$textarea.data(DATA_KEYS.editorInstance, { cmWe });

				initWikificator().then(function() {
					addWikificatorToolbarButton($textarea);
					applyKeyboardShortcuts($textarea, cmWe);
				});
			})
			.catch(function(error) {
				$textarea.removeData(DATA_KEYS.initialized);
				mw.log.error('[qe-translate] Failed to initialize editor:', error);
			});
	}

	function initInRoot(rootNode) {
		const $root = rootNode ? $(rootNode) : $(document.body);
		$root.find(SELECTORS.translationTextarea).addBack(SELECTORS.translationTextarea).each(function() {
			initializeTextarea($(this));
		});
	}

	function cleanupRemoved(rootNode) {
		const $root = $(rootNode);
		$root.find(SELECTORS.translationTextarea).addBack(SELECTORS.translationTextarea).each(function() {
			destroyEditor($(this));
		});
	}

	function observeChanges() {
		if ($(document.body).data(DATA_KEYS.observerAttached)) {
			return;
		}
		$(document.body).data(DATA_KEYS.observerAttached, true);

		const observer = new MutationObserver(function(mutations) {
			for (const mutation of mutations) {
				for (const node of mutation.removedNodes) {
					if (node.nodeType === Node.ELEMENT_NODE) {
						cleanupRemoved(node);
					}
				}
				for (const node of mutation.addedNodes) {
					if (node.nodeType === Node.ELEMENT_NODE) {
						initInRoot(node);
					}
				}
			}
		});

		observer.observe(document.body, {
			childList: true,
			subtree: true
		});
	}

	$(function() {
		initInRoot(document.body);
		observeChanges();
	});
})();
