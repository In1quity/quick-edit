// Quick Edit gadget
// Edit sections of a page without leaving the article
// Based on [[:en:w:User:BrandonXLF/QuickEdit]] by [[:en:w:User:BrandonXLF]]
// Some changes from [[meta:User:Jack who built the house/editHere.js]] by [[meta:User:Jack who built the house]]
// Extra functions and refactoring by [[meta:Iniquity]]

;(function() {
	const titleRegexp = new RegExp(
		mw.config
			.get('wgArticlePath')
			.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
			.replace(/\\\$1/, '([^?]+)') + '|[?&]title=([^&#]*)'
	);

	let apiSingleton;

	function api(func, params) {
		if (!apiSingleton) {
			apiSingleton = new mw.Api();
		}

		$.extend(params, {
			errorformat: 'html',
			errorlang: mw.config.get('wgUserLanguage'),
			errorsuselocal: true
		});

		return apiSingleton[func](params).fail(function(_, data) {
			mw.notify(apiSingleton.getErrorMessage(data), {
				type: 'error',
				tag: 'qe'
			});
		});
	}

	function getPageInfo(title, sectionID) {
		qeLog('getPageInfo:request', { title, sectionID });
		return api('get', {
			action: 'query',
			curtimestamp: 1,
			prop: 'revisions',
			indexpageids: 1,
			titles: title,
			rvprop: [ 'timestamp', 'content' ],
			rvslots: 'main',
			rvsection: sectionID
		}).then(function(res) {
			const pageId = res && res.query && res.query.pageids && res.query.pageids[0];
			const page = pageId && res.query.pages && res.query.pages[pageId];
			const rev = page && page.revisions && page.revisions[0];
			const exists = !!(page && !page.missing && page.revisions && page.revisions.length);

			const full = rev && rev.slots && rev.slots.main ? rev.slots.main['*'] : '';
			const base = (rev && rev.timestamp) || res.curtimestamp;

			const result = {
				start: res.curtimestamp,
				base,
				full,
				exists
			};
			qeLog('getPageInfo:response', {
				exists,
				hasRev: !!rev,
				fullLength: full ? full.length : 0
			});
			return result;
		});
	}

	function getPreviewCallback(editor) {
		editor.children('.preview').remove();

		new OO.ui.ProgressBarWidget().$element.addClass('qe-progress-bar').appendTo(editor);

		return function(html) {
			editor.children('.preview').remove();
			editor.children('.qe-progress-bar').remove();

			const $preview = $('<div>')
				.html(html)
				.addClass('qe-border-color-base qe-preview-block')
				.addClass('preview')
				.appendTo(editor);
			mw.hook('wikipage.content').fire($preview);
		};
	}

	function qeDebugEnabled() {
		try {
			return (
				Boolean(window.qeDebug) || (localStorage && localStorage.getItem && localStorage.getItem('qeDebug') === '1')
			);
		} catch {
			return false;
		}
	}

	function qeLog() {
		if (!qeDebugEnabled()) return;
		try {
			console.log.apply(console, [ '[qe]' ].concat([].slice.call(arguments)));
		} catch {}
	}

	function smoothScrollToElement(el, duration) {
		const $el = el && el.jquery ? el : $(el);

		if (!$el || !$el.length) return;

		const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
		const elementHeight = $el.outerHeight();
		const offsetTop = $el.offset().top;
		const scrollTop = window.pageYOffset || document.documentElement.scrollTop || 0;
		const visibleTop = scrollTop;
		const visibleBottom = scrollTop + viewportHeight;
		const elementBottom = offsetTop + elementHeight;
		const fits = elementHeight <= viewportHeight;
		const fullyVisible = offsetTop >= visibleTop && elementBottom <= visibleBottom;
		qeLog('smoothScrollToElement:start', {
			viewportHeight,
			elementHeight,
			offsetTop,
			scrollTop,
			fits,
			fullyVisible
		});

		// If fits and already fully visible, do not scroll
		if (fits && fullyVisible) {
			qeLog('smoothScrollToElement:skip (fits and visible)');
			return Promise.resolve(false);
		}

		// Otherwise, bring editor to center; if taller than viewport, center visible window around it
		const targetTop = Math.max(
			0,
			Math.round(offsetTop - ((viewportHeight - Math.min(elementHeight, viewportHeight)) / 2))
		);
		const animDuration = typeof duration === 'number' ? duration : 400;
		qeLog('smoothScrollToElement:target', { targetTop, duration: animDuration });

		// Prefer jQuery animate for broader smooth-scroll support (as in common MediaWiki gadgets)
		try {
			const $doc = $('html, body');
			if (typeof $doc.stop === 'function' && typeof $doc.animate === 'function') {
				qeLog('smoothScrollToElement:path = jquery');
				return new Promise(function(resolve) {
					$doc.stop(true).animate({ scrollTop: targetTop }, animDuration, 'swing', function() {
						resolve(true);
					});
				});
			}
		} catch {}

		// Fallback to native smooth scrolling if supported
		try {
			qeLog('smoothScrollToElement:path = native');
			window.scrollTo({ top: targetTop, behavior: 'smooth' });
			return new Promise(function(resolve) {
				setTimeout(function() {
					resolve(true);
				}, animDuration);
			});
		} catch {}

		// rAF fallback for browsers without native smooth behavior
		try {
			qeLog('smoothScrollToElement:path = rAF');
			return new Promise(function(resolve) {
				const startY = window.pageYOffset || document.documentElement.scrollTop || 0;
				const change = targetTop - startY;
				let startTime = null;

				function easeInOutCubic(t) {
					return t < 0.5 ? 4 * t * t * t : 1 - (Math.pow((-2 * t) + 2, 3) / 2);
				}

				function step(timestamp) {
					if (!startTime) startTime = timestamp;
					const elapsed = timestamp - startTime;
					const progress = Math.min(1, elapsed / animDuration);
					const eased = easeInOutCubic(progress);
					window.scrollTo(0, Math.round(startY + (change * eased)));
					if (progress < 1) {
						requestAnimationFrame(step);
					} else {
						qeLog('smoothScrollToElement:done');
						resolve(true);
					}
				}

				requestAnimationFrame(step);
			});
		} catch {
			window.scrollTo(0, targetTop);
			return Promise.resolve(true);
		}
	}

	function focusWithoutScroll(element) {
		if (!element) return;

		try {
			// Save current scroll position
			const x = window.pageXOffset || document.documentElement.scrollLeft || 0;
			const y = window.pageYOffset || document.documentElement.scrollTop || 0;
			qeLog('focusWithoutScroll:start', { x, y });

			try {
				// Modern browsers
				element.focus({ preventScroll: true });
			} catch {
				// Fallback
				element.focus();
			}

			// Restore scroll to avoid jump caused by focus
			window.scrollTo(x, y);
			qeLog('focusWithoutScroll:restore', { x, y });
		} catch {}
	}

	function showCompare(editor, title, from, to) {
		mw.loader.load('mediawiki.diff.styles');

		api('post', {
			action: 'compare',
			fromslots: 'main',
			'fromtext-main': from,
			fromtitle: title,
			frompst: 'true',
			toslots: 'main',
			'totext-main': to,
			totitle: title,
			topst: 'true'
		})
			.then(function(r) {
				return r.compare['*']
					? $('<table>')
						.addClass('diff')
						.append(
							$('<colgroup>').append(
								$('<col>').addClass('diff-marker'),
								$('<col>').addClass('diff-content'),
								$('<col>').addClass('diff-marker'),
								$('<col>').addClass('diff-content')
							)
						)
						.append(r.compare['*'])
					: mw.msg('diff-empty');
			})
			.then(getPreviewCallback(editor));
	}

	// Parts taken from EditPage::extractSectionTitle and Parser::stripSectionName
	function getSectionSummary(text) {
		const match = text.match(/^(=+)(.+)\1\s*(\n|$)/);

		return !match
			? ''
			: '/* ' +
					match[2]
						.trim()
						// Strip internal link markup
						.replace(/\[\[:?([^[|]+)\|([^[]+)\]\]/g, '$2')
						.replace(/\[\[:?([^[]+)\|?\]\]/g, '$1')
						// Strip external link markup
						.replace(new RegExp('\\[(?:' + mw.config.get('wgUrlProtocols') + ')([^ ]+?) ([^\\[]+)\\]', 'ig'), '$2')
						// Remove wikitext quotes
						.replace(/(''|'''|''''')(?!')/g, '')
						// Strip HTML tags
						.replace(/<[^>]+?>/g, '') +
					' */ ';
	}

	async function showEditor($element) {
		const progress = new OO.ui.ProgressBarWidget();

		// https://www.mediawiki.org/wiki/Heading_HTML_changes
		// Cannot use .closest() because DiscussionTools nests an h2 within a .mw-heading
		const heading = $element.parents(':header, .mw-heading').last();

		let matcher = heading.nextUntil.bind(heading);
		let inserter = heading.after.bind(heading);
		const targetEl = $element.siblings('.qe-target').last();
		const href = (targetEl && targetEl.attr && targetEl.attr('href')) || '';
		const titleMatch = (href && href.match && href.match(titleRegexp)) || [];
		const fallbackTitle = mw.config.get('wgPageName');
		const title = decodeURIComponent(titleMatch[1] || titleMatch[2] || fallbackTitle);
		const sectionMatch = /[?&]v?e?section=T?-?(\d*)/.exec(href) || [];
		const sectionID = sectionMatch[1] !== undefined && sectionMatch[1] !== '' ? sectionMatch[1] : '0';
		qeLog('showEditor:target', { href, title, sectionID });

		if (!heading.closest('.mw-parser-output').length) {
			const $articleContent = $('#mw-content-text');
			qeLog('showEditor:container', { mwContentText: $articleContent.length });

			matcher = function(selector) {
				const $child = $articleContent.children(selector).first();

				if ($child.length) {
					return $child.prevAll();
				}
				return $articleContent.children();
			};
			inserter = $articleContent.prepend.bind($articleContent);
		}

		inserter(progress.$element.addClass('qe-progress-bar'));
		qeLog('showEditor:progress-inserted');

		$element.addClass('qe-loading');
		$('.qe-hide').removeClass('qe-hide');
		$('.qe-heading').removeClass('qe-heading');
		$('#qe-editor').remove();

		qeLog('showEditor:fetching');
		getPageInfo(title, sectionID).then(
			async function(r) {
				qeLog('showEditor:received', { exists: r && r.exists, fullLength: r && r.full ? r.full.length : 0 });
				await new mw.Api().loadMessages([
					'publishchanges',
					'tooltip-publish',
					'accesskey-publish',
					'showpreview',
					'tooltip-preview',
					'accesskey-preview',
					'showdiff',
					'tooltip-diff',
					'accesskey-diff',
					'cancel',
					'word-separator',
					'brackets',
					'diff-empty',
					'summary',
					'minoredit',
					'summary-preview'
				]);

				const start = r.start;
				const base = r.base;
				const full = r.full;
				const isNewPage = !r.exists;
				let saving = false;
				let expanded = false;
				const remainderStart = full.match(/\n=+.+=+(?:\n|$)/);
				const part = isNewPage ? '' : remainderStart ? full.substring(0, remainderStart.index) : full;
				const remainder = isNewPage ? '' : remainderStart ? full.substring(remainderStart.index) : '';
				let level = 0;

				full.replace(/^(=+).+?(=+)(?:\n|$)/, function(m, a, b) {
					level = Math.min(a.length, b.length);
					return m;
				});

				let levelMatch = 'h1';
				for (let i = 2; i <= level; i++) levelMatch += ', h' + i + ':has(*), .mw-heading' + i;

				const partSection = matcher(':header:has(*), .mw-heading');
				const fullSection = matcher(levelMatch)
				;((textarea = new OO.ui.MultilineTextInputWidget({
					rows: 1,
					maxRows: 20,
					autosize: true,
					value: part
				})),
				(summary = new OO.ui.TextInputWidget({
					value: isNewPage ? '' : getSectionSummary(part)
				})),
				(minor = new OO.ui.CheckboxInputWidget({
					accessKey: 'i'
				})),
				(save = new OO.ui.ButtonInputWidget({
					label: mw.msg('publishchanges'),
					title:
							mw.msg('tooltip-publish') +
							(mw.msg('accesskey-publish') ? ' [' + mw.msg('accesskey-publish') + ']' : '') +
							(mw.msg('word-separator') ? mw.msg('word-separator') : ' ') +
							(mw.msg('brackets')
								? mw.msg('brackets').replace('$1', 'alt-shift-' + (mw.msg('accesskey-publish') || ''))
								: ''),
					flags: [ 'primary', 'progressive' ],
					accessKey: 's'
				})),
				(preview = new OO.ui.ButtonInputWidget({
					label: mw.msg('showpreview'),
					title:
							mw.msg('tooltip-preview') +
							(mw.msg('accesskey-preview') ? ' [' + mw.msg('accesskey-preview') + ']' : '') +
							(mw.msg('word-separator') ? mw.msg('word-separator') : ' ') +
							(mw.msg('brackets')
								? mw.msg('brackets').replace('$1', 'alt-shift-' + (mw.msg('accesskey-preview') || ''))
								: '')
				})),
				(compare = new OO.ui.ButtonInputWidget({
					label: mw.msg('showdiff'),
					title:
							mw.msg('tooltip-diff') +
							(mw.msg('accesskey-diff') ? ' [' + mw.msg('accesskey-diff') + ']' : '') +
							(mw.msg('word-separator') ? mw.msg('word-separator') : ' ') +
							(mw.msg('brackets')
								? mw.msg('brackets').replace('$1', 'alt-shift-' + (mw.msg('accesskey-diff') || ''))
								: '')
				})),
				(cancel = new OO.ui.ButtonInputWidget({
					useInputTag: true,
					label: mw.msg('cancel'),
					title: mw.msg('cancel'),
					flags: [ 'secondary', 'destructive' ]
				})),
				(more = new OO.ui.ButtonInputWidget({
					label: '+',
					title: 'Edit the entire section (including subsections)'
				})),
				(buttons = new OO.ui.HorizontalLayout({
					items: [ save, preview, compare, cancel ]
				})));

				if (!isNewPage && part !== full) {
					buttons.addItems([ more ], 3);
				}

				partSection.addClass('qe-hide');
				heading.addClass('qe-heading');
				$element.removeClass('qe-loading');
				progress.$element.remove();
				textarea.$input.addClass('qe-textarea');

				summary.on('enter', function() {
					save.emit('click');
				});

				save.on('click', function() {
					if (saving) return;

					const fullText = textarea.getValue() + (expanded ? '' : remainder);
					saving = true;
					save.setLabel('Saving...');
					compare.setDisabled(true);
					preview.setDisabled(true);
					cancel.setDisabled(true);
					more.setDisabled(true);

					api('postWithEditToken', {
						action: 'edit',
						title,
						section: isNewPage ? undefined : sectionID,
						summary: summary.getValue(),
						text: fullText,
						minor: minor.isSelected() ? true : undefined,
						notminor: minor.isSelected() ? undefined : true,
						starttimestamp: start,
						basetimestamp: base,
						createonly: isNewPage ? true : undefined
					}).then(
						function() {
							api('get', {
								action: 'parse',
								page: mw.config.get('wgPageName'),
								prop: [ 'text', 'categorieshtml' ]
							}).then(function(r) {
								const contentText = $('#mw-content-text'),
									catLinks = $('#catlinks');

								// If the page existed, replace only the parser output; for new pages, replace entire #mw-content-text
								const $parserOutput = contentText.find('.mw-parser-output');
								if ($parserOutput.length) {
									$parserOutput.replaceWith(r.parse.text['*']);
								} else {
									contentText.html(r.parse.text['*']);
								}
								mw.hook('wikipage.content').fire(contentText);

								if (catLinks.length) {
									catLinks.replaceWith(r.parse.categorieshtml['*']);
									mw.hook('wikipage.categories').fire($('#catlinks'));
								}

								// Clean up WikiEditor and CodeMirror after successful save
								if (typeof textarea.$input.wikiEditor === 'function') {
									try {
										// Destroy CodeMirror first if it exists
										const $cmWrapper = textarea.$input.closest('.ext-codemirror-wrapper');
										if ($cmWrapper.length) {
											const cmInstance = $cmWrapper.data('cmInstance');
											if (cmInstance && typeof cmInstance.destroy === 'function') {
												cmInstance.destroy();
											}
										}

										// Then destroy WikiEditor
										textarea.$input.wikiEditor('destroy');
									} catch (e) {
										console.error('Error destroying WikiEditor/CodeMirror after save:', e);
									}
								}

								// Remove editor and restore page layout after successful save
								editor.remove();
								heading.removeClass('qe-heading');
								fullSection.removeClass('qe-hide');

								// Signal the editor is closing
								if (window.qeIntegrations && typeof window.qeIntegrations.onEditorClose === 'function') {
									window.qeIntegrations.onEditorClose();
								}

								saving = false;
							});
						},
						function(code) {
							if (code === 'editconflict') {
								showEditConflict(editor, title, sectionID, fullText).then(function(r) {
									start = r.start;
									base = r.base;
									textarea = r.textarea;
									expanded = true;
								});
							}

							compare.setDisabled(false);
							preview.setDisabled(false);
							cancel.setDisabled(false);
							more.setDisabled(expanded);
							saving = false;
							save.setLabel('Save');
						}
					);
				});

				preview.on('click', function() {
					const summaryValue = summary.getValue();
					// Split summary into section and rest text
					const sectionMatch = summaryValue.match(/^\/\*\s*([^*]+?)\s*\*\/(.*)$/);
					let summaryHtml = '';
					if (sectionMatch) {
						const section = sectionMatch[1].trim();
						const rest = sectionMatch[2] ? sectionMatch[2].trimStart() : '';
						const anchor = '#' + section.replace(/ /g, '_');
						// Generate HTML for link to section with comment and arrow
						summaryHtml =
							'<span class="comment"><span class="autocomment">&#8594;<a href="' +
							anchor +
							'"><bdi dir="ltr">' +
							section +
							'</bdi></a>: </span>';
						// Parse only rest text
						const restParsePromise = api('post', {
							action: 'parse',
							title,
							prop: 'text',
							pst: 'true',
							disablelimitreport: 'true',
							disableeditsection: 'true',
							sectionpreview: 'true',
							disabletoc: 'true',
							text: rest
						});
						const mainPreviewPromise = api('post', {
							action: 'parse',
							title,
							prop: 'text',
							pst: 'true',
							disablelimitreport: 'true',
							disableeditsection: 'true',
							sectionpreview: 'true',
							disabletoc: 'true',
							text: textarea.getValue()
						});
						Promise.all([ restParsePromise, mainPreviewPromise ])
							.then(function([ restRes, mainRes ]) {
								// Remove outer <div> using jQuery or regex
								let restHtml = restRes.parse.text['*'];
								if (restHtml.startsWith('<div')) {
									// jQuery preferred if available
									try {
										restHtml = $(restHtml).html();
									} catch {
										restHtml = restHtml
											.replace(/^<div[^>]*>[\s\n\r]*<p>/, '<div>')
											.replace(/<\/p>[\s\n\r]*<\/div>$/, '</div>');
									}
								}
								// Remove only outer <p>...</p> if it wraps the entire result
								restHtml = restHtml.replace(/^<p>([\s\S]*)<\/p>$/i, '$1');

								const summaryPreviewHtml =
									'<div class="qe-summary-preview qe-border-color-base">' +
									'<b>' +
									mw.msg('summary-preview') +
									'</b><br>' +
									summaryHtml +
									restHtml +
									'</span>' +
									'</div>';
								const mainPreviewHtml = mainRes.parse.text['*'] + '<div style="clear:both;"></div>';
								return summaryPreviewHtml + mainPreviewHtml;
							})
							.then(getPreviewCallback(editor));
					} else {
						// No pattern /* ... */ — parse as wikitext
						const summaryParsePromise = api('post', {
							action: 'parse',
							title,
							prop: 'text',
							pst: 'true',
							disablelimitreport: 'true',
							disableeditsection: 'true',
							sectionpreview: 'true',
							disabletoc: 'true',
							text: summaryValue
						});
						const mainPreviewPromise = api('post', {
							action: 'parse',
							title,
							prop: 'text',
							pst: 'true',
							disablelimitreport: 'true',
							disableeditsection: 'true',
							sectionpreview: 'true',
							disabletoc: 'true',
							text: textarea.getValue()
						});
						Promise.all([ summaryParsePromise, mainPreviewPromise ])
							.then(function([ summaryRes, mainRes ]) {
								const summaryPreviewHtml =
									'<div class="qe-summary-preview qe-border-color-base">' +
									'<b>' +
									mw.msg('summary-preview') +
									'</b><br>' +
									'<span class="comment">' +
									summaryRes.parse.text['*'] +
									'</span>' +
									'</div>';
								const mainPreviewHtml = mainRes.parse.text['*'] + '<div style="clear:both;"></div>';
								return summaryPreviewHtml + mainPreviewHtml;
							})
							.then(getPreviewCallback(editor));
					}
				});

				compare.on('click', function() {
					showCompare(editor, title, part + (expanded ? remainder : ''), textarea.getValue());
				});

				cancel.on('click', function() {
					// Clean up WikiEditor and CodeMirror before removing the editor
					if (typeof textarea.$input.wikiEditor === 'function') {
						try {
							// Destroy CodeMirror first if it exists
							const $cmWrapper = textarea.$input.closest('.ext-codemirror-wrapper');
							if ($cmWrapper.length) {
								const cmInstance = $cmWrapper.data('cmInstance');
								if (cmInstance && typeof cmInstance.destroy === 'function') {
									cmInstance.destroy();
								}
							}

							// Then destroy WikiEditor
							textarea.$input.wikiEditor('destroy');
						} catch (e) {
							console.error('Error destroying WikiEditor/CodeMirror:', e);
						}
					}

					editor.remove();
					heading.removeClass('qe-heading');
					fullSection.removeClass('qe-hide');
					// Signal the editor is closing
					if (window.qeIntegrations && typeof window.qeIntegrations.onEditorClose === 'function') {
						window.qeIntegrations.onEditorClose();
					}
				});

				more.on('click', function() {
					expanded = true;
					textarea.setValue(textarea.getValue() + remainder);

					if (typeof textarea.adjustSize === 'function') {
						textarea.adjustSize(true);
					}

					// Step-by-step height debugging: find the first .ext-codemirror-wrapper on the page
					const $wrapper = $('.ext-codemirror-wrapper').first();
					setTimeout(function() {
						const $textarea = $wrapper.find('textarea');
						if ($textarea.length) {
							const height = $textarea.outerHeight();
							const $nextDiv = $textarea.next('div');
							if ($nextDiv.length) {
								$nextDiv.height(height);
								$nextDiv.css('height', height + 'px');
								$nextDiv[0].style.setProperty('height', height + 'px', 'important');
							}
						}
					}, 5);

					fullSection.addClass('qe-hide');
					more.setDisabled(true);
				});

				const editor = $('<div id="qe-editor">').append(
					$('<div>')
						.addClass('qe-editor-block qe-background-color-interactive qe-color-base qe-border-color-base')
						.append(
							textarea.$element.addClass('qe-textarea'),
							$('<div>')
								.addClass('qe-edit-options')
								.append(
									$('<div id="wpSummaryWidget">')
										.addClass('qe-border-color-base')
										.append(
											$('<div>').html(mw.message('summary').parse()),
											summary.$element.addClass('qe-summary-input')
										),
									new OO.ui.FieldLayout(minor, {
										label: new OO.ui.HtmlSnippet(mw.message('minoredit').parse()),
										align: 'inline'
									}).$element.addClass('qe-minoredit-block'),
									buttons.$element.addClass('qe-buttons qe-border-color-base'),
									title !== mw.config.get('wgPageName')
										? $('<div>')
											.addClass('qe-not-current-page qe-border-color-base')
											.append(
												'Editing page: ',
												$('<a>')
													.attr('href', mw.config.get('wgArticlePath').replace('$1', title))
													.addClass('qe-not-current-page-link')
													.text(title.replace(/_/g, ' '))
											)
										: undefined
								)
						)
				);

				inserter(editor);
				qeLog('showEditor:inserted');

				// Smoothly scroll to the editor only if it does not fit the viewport
				let didSmoothScroll = false;
				function maybeSmoothScroll() {
					try {
						const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
						const elementHeight = editor && editor.outerHeight ? editor.outerHeight() : 0;
						const offsetTop = editor && editor.offset ? editor.offset().top : 0;
						const scrollTop = window.pageYOffset || document.documentElement.scrollTop || 0;
						const visibleTop = scrollTop;
						const visibleBottom = scrollTop + viewportHeight;
						const elementBottom = offsetTop + elementHeight;
						const fits = elementHeight <= viewportHeight;
						const fullyVisible = offsetTop >= visibleTop && elementBottom <= visibleBottom;
						const needScroll = !(fits && fullyVisible);
						qeLog('maybeSmoothScroll:check', {
							viewportHeight,
							elementHeight,
							offsetTop,
							scrollTop,
							fits,
							fullyVisible,
							needScroll
						});
						if (!didSmoothScroll && needScroll) {
							didSmoothScroll = true;
							qeLog('maybeSmoothScroll:run');
							// Chain focusing after smooth scrolling completes to avoid jump
							smoothScrollToElement(editor, 450).then(function() {
								qeLog('maybeSmoothScroll:done');
								if (textarea && textarea.$input && textarea.$input[0]) {
									focusWithoutScroll(textarea.$input[0]);
								}
							});
						} else {
							qeLog('maybeSmoothScroll:skip');
						}
					} catch {}
				}
				// Wait a frame to let layout settle, then smooth scroll if needed
				requestAnimationFrame(function() {
					setTimeout(maybeSmoothScroll, 0);
				});
				setTimeout(function() {
					if (textarea && textarea.$input && textarea.$input[0]) {
						focusWithoutScroll(textarea.$input[0]);
					}
				}, 0);

				// Initialize WikiEditor with CodeMirror for the OO.ui textarea
				// CodeMirror v6 modules moved (T373720)
				mw.loader
					.using([ 'ext.wikiEditor', 'ext.CodeMirror.WikiEditor', 'ext.CodeMirror.mode.mediawiki' ])
					.then(function(require) {
						if (typeof mw.addWikiEditor === 'function') {
							try {
								mw.addWikiEditor(textarea.$input);
								textarea.$input.wikiEditor({
									toolbar: {
										format: {},
										insert: {},
										advanced: {}
									}
								});
								const CodeMirrorWikiEditor = require('ext.CodeMirror.WikiEditor');
								const mediawikiLang = require('ext.CodeMirror.mode.mediawiki');
								const cmWe = new CodeMirrorWikiEditor(textarea.$input[0], mediawikiLang());
								cmWe.initialize();
								// After CodeMirror init, focus editor and ensure it's in view smoothly
								try {
									if (cmWe && cmWe.view && typeof cmWe.view.focus === 'function') {
										// CodeMirror focus may scroll — avoid by restoring scroll later
										const x = window.pageXOffset || document.documentElement.scrollLeft || 0;
										const y = window.pageYOffset || document.documentElement.scrollTop || 0;
										cmWe.view.focus();
										window.scrollTo(x, y);
									} else if (textarea && textarea.$input && textarea.$input[0]) {
										focusWithoutScroll(textarea.$input[0]);
									}
								} catch {}
								maybeSmoothScroll();
							} catch (e) {
								console.error('[qe] Error initializing WikiEditor with CodeMirror:', e);
							}
						}

						// Force integration call via setTimeout
						setTimeout(function() {
							if (window.qeIntegrations && typeof window.qeIntegrations.applyExternalIntegrations === 'function') {
								window.qeIntegrations.applyExternalIntegrations(textarea, summary);
							} else {
								console.warn('[qe] qeIntegrations or applyExternalIntegrations not found');
							}
						}, 50);
					})
					.catch(function(error) {
						console.error('[qe] Failed to load WikiEditor, CodeMirror, or Wikificator:', error);
					});

				// Integration of external tools via hook
				textarea.$input.on('wikiEditor-toolbar-done', function() {
					if (window.qeIntegrations && typeof window.qeIntegrations.applyExternalIntegrations === 'function') {
						window.qeIntegrations.applyExternalIntegrations(textarea, summary);
					} else {
						console.warn('[qe] qeIntegrations or applyExternalIntegrations not found');
					}
				});

				// Fix cases when editing a section next to two floating images like at
				// https://en.wikipedia.org/w/index.php?title=Elevation&oldid=1235703526#Aviation
				textarea.updatePosition();
			},
			function() {
				$element.removeClass('qe-loading');
				progress.$element.remove();
			}
		);
	}

	//  FIXIT: It is necessary to rework it to call the standard MediaWiki interface, it can also be done in an iframe
	function showEditConflict(editor, title, sectionID, text) {
		return getPageInfo(title, sectionID).then(function(r) {
			const textarea = new OO.ui.MultilineTextInputWidget({
					rows: 1,
					maxRows: 20,
					autosize: true,
					value: r.full
				}),
				textarea2 = new OO.ui.MultilineTextInputWidget({
					rows: 1,
					maxRows: 20,
					autosize: true,
					value: text
				});

			function syncSize() {
				textarea.styleHeight = -1;
				textarea.adjustSize(true);

				textarea2.styleHeight = -1;
				textarea2.adjustSize(true);

				const height = Math.max(textarea.$input.height(), textarea2.$input.height());
				textarea.$input.height(height);
				textarea2.$input.height(height);
			}

			textarea.$input.addClass('qe-textarea');
			editor.find('> :first-child > :first-child').remove();

			$('<table>')
				.addClass('qe-border-color-base')
				.css({
					width: '100%',
					borderWidth: '1px',
					borderStyle: 'solid',
					borderBottom: 'none',
					borderSpacing: '0',
					margin: '0 !important'
				})
				.append(
					$('<tr>').append(
						$('<th>').addClass('qe-table-th').text('Their version (to be saved)'),
						$('<th>')
							.css({
								width: '50%',
								paddingTop: '4px'
							})
							.text('Your version')
					),
					$('<tr>').append(
						$('<td>')
							.css({
								width: '50%',
								padding: '4px 4px 0 8px'
							})
							.append(
								textarea.$element.css({
									width: '100%',
									maxWidth: '100%',
									fontFamily: 'monospace, monospace'
								})
							),
						$('<td>')
							.css({
								width: '50%',
								padding: '4px 8px 0 4px'
							})
							.append(
								textarea2.$element.css({
									width: '100%',
									maxWidth: '100%',
									fontFamily: 'monospace, monospace'
								})
							)
					)
				)
				.prependTo(editor.find('> :first-child'));

			textarea.on('change', syncSize);
			textarea2.on('change', syncSize);
			syncSize();
			showCompare(editor, title, text, r.full);

			r.textarea = textarea;
			return r;
		});
	}

	function clickHandler(event) {
		const $element = $(event.target).closest('.qe-editlink');

		if (!$element.length || $element.hasClass('qe-loading')) return;

		event.preventDefault();

		showEditor($element);
	}

	$.when(mw.loader.using([ 'oojs-ui-core' ]), $.ready).done(function() {
		const $body = $(document.body);

		$body.on('click', clickHandler);
	});
})();
