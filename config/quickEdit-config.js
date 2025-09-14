(function () {
    window.qeIntegrations = {
        applyExternalIntegrations: function (textarea, summary) {
            // --- summaryButtons ---
            mw.loader.using(['mediawiki.ui.button', 'mediawiki.util']).then(function () {
                summary.$input.attr('id', 'wpSummary');
                mw.loader.load('//ru.wikipedia.org/w/index.php?title=MediaWiki:Gadget-summaryButtons.css&action=raw&ctype=text/css', 'text/css');
                $.getScript('//ru.wikipedia.org/w/index.php?title=MediaWiki:Gadget-summaryButtons.js&action=raw&ctype=text/javascript', function () {
                    if (typeof window.initSummaryButtons === 'function') {
                        window.initSummaryButtons('classic');
                    } else {
                        console.warn('[qe-config] summaryButtons: initSummaryButtons not found');
                    }
                });
            });

            // --- Wikificator and URLDecoder ---
            // Explicitly load gadgets via ResourceLoader
            mw.loader.load('//ru.wikipedia.org/w/index.php?title=MediaWiki:Gadget-wikificator.js&action=raw&ctype=text/javascript');
            mw.loader.load('//ru.wikipedia.org/w/index.php?title=MediaWiki:Gadget-urldecoder.js&action=raw&ctype=text/javascript');

            var $input = textarea.$input;
            var $wikiEditorUI = $input.closest('.wikiEditor-ui');
            var toolbarReady = $wikiEditorUI.length && $wikiEditorUI.find('.toolbar').length;

            // --- ProveIt ---
            if (
                typeof $input.wikiEditor === 'function' &&
                toolbarReady
            ) {
                try {
                    var gadgetsTools = {
                        wikificator: {
                            label: 'Викификатор — автоматический обработчик текста (Ctrl+Alt+W)',
                            type: 'button',
                            icon: 'https://upload.wikimedia.org/wikipedia/commons/0/06/Wikify-toolbutton.png',
                            action: {
                                type: 'callback',
                                execute: function () {
                                    if (typeof window.Wikify === 'function') {
                                        window.Wikify($input[0]);
                                    } else {
                                        console.warn('[qe-config] Wikify not found');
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
                                execute: function () {
                                    if (typeof window.urlDecoderRun === 'function') {
                                        window.urlDecoderRun($input[0]);
                                    } else {
                                        console.warn('[qe-config] urlDecoderRun not found');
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
                    $input.on('keydown', function (e) {
                        const isCmdModifierPressed = $.client.profile().platform === 'mac' ? e.metaKey : e.ctrlKey;
                        if (isCmdModifierPressed && !e.shiftKey && e.altKey && e.keyCode === 87) {
                            if (typeof window.Wikify === 'function') {
                                window.Wikify($input[0]);
                            } else {
                                console.warn('[qe-config] Wikify not found');
                            }
                        }
                    });
                } catch (e) {
                    console.error('Error integrating Wikificator/URLDecoder/ProveIt:', e);
                }
            } else {
                console.warn('[qe-config] Toolbar not ready or wikiEditor not a function', { $input, toolbarReady });
            }

            // --- ProveIt ---
            if (typeof textarea !== 'undefined' && textarea.$input) {
                textarea.$input.attr('id', 'wpTextbox1');
                // Force the hook to fire so that ProveIt initializes
                if (typeof mw !== 'undefined' && mw.hook) {
                    mw.hook('wikipage.editform').fire();
                }
                var proveItTries = 0;
                (function waitForProveIt() {
                    var $wpTextbox1 = $('#wpTextbox1');
                    if ($wpTextbox1.length && typeof $wpTextbox1.textSelection === 'function') {
                        if (window.ProveIt && typeof window.ProveIt.init === 'function') {
                            window.ProveIt.init();
                        } else {
                            if (proveItTries < 30) { // wait up to 3 seconds
                                proveItTries++;
                                setTimeout(waitForProveIt, 100);
                            }
                        }
                    }
                })();
            }
            if (window.ProveIt && typeof window.ProveIt.init === 'function') {
                window.ProveIt.init();
            }
            if (typeof mw !== 'undefined' && mw.loader && mw.loader.getState) {
                var proveitState = mw.loader.getState('//www.mediawiki.org/w/load.php?modules=ext.gadget.Global-ProveIt');
                if (proveitState !== 'ready') {
                    console.warn('[qe-config] ProveIt script is not loaded (state: ' + proveitState + ')');
                }
            }
            if (window.ProveIt) {
                if (typeof window.ProveIt.init === 'function') {
                    window.ProveIt.init();
                }
            }
        },
        onEditorClose: function() {
            $('#proveit').remove();
        }
    };
})();
