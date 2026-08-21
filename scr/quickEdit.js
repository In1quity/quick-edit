;(function() {
	function addLinksToChildren($root) {
		$root = $($root);
		if (!$root.length) {
			return;
		}
		// WikiEditor/CodeMirror (and preview) re-fire wikipage.content.
		// Do not tear down an open editor when that happens.
		if (
			$('#qe-editor').length &&
			($root.is('#qe-editor') || $root.find('#qe-editor').length || $root.closest('#qe-editor').length)
		) {
			return;
		}
		$root.find('#qe-editor, .qe-section').remove();
		const mobile = mw.config.get('skin') === 'minerva';
		const $editHereLink = $('<a>').addClass('qe-section qe-editlink').attr('href', '#');
		if (mobile) {
			$editHereLink
				.addClass('qe-icon qe-minerva-icon')
				.attr('role', 'button')
				.attr('tabindex', '0')
				.append(
					$(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))
						.attr('width', 20)
						.attr('height', 20)
						.attr('viewBox', '0 0 20 20')
						.attr('aria-hidden', 'true')
						.addClass('mw-invert')
						.html(
							'<path d="M20 14.4286L16.4 14.4286L16.4 7L14.6 7L14.6 14.4286L11 14.4286L15.5 20L20 14.4286Z" /><path fill-rule="evenodd" clip-rule="evenodd" d="M16.4 7.63119V7H15.7688L16.4 7.63119ZM14.6 10.1498L15.7094 9.04044L14.6 7.93109V10.1498ZM13.7688 5L18.4 5V6.31934L18.7092 6.00057C18.8955 5.81322 19 5.55978 19 5.2956C19 5.03143 18.8955 4.77799 18.7092 4.59063L15.3694 1.29078C15.182 1.10454 14.9286 1 14.6644 1C14.4002 1 14.1468 1.10454 13.9594 1.29078L11.9995 3.23069L13.7688 5ZM9.27453 15.4753L5.74979 19H1V14.2502L10.9596 4.29065L12.6 5.93109V12.1498L12.3212 12.4286H6.81374L9.27453 15.4753Z" />'
						)
				);
		} else {
			$editHereLink.text('quick edit');
		}
		$root.find('.mw-editsection').each(function() {
			$('[href*="section="]', this).last().after($editHereLink.clone(true)).addClass('qe-target');
		});
	}

	$(function() {
		addLinksToChildren($(document.body));
		mw.hook('wikipage.content').add(addLinksToChildren);
	});

	let loaded = false;
	$(document.body).on('click', '.qe-editlink', function(e) {
		const $editLink = $(e.target).closest('.qe-editlink');
		if (loaded) return;
		e.preventDefault();
		loaded = true;
		// Load CSS
		mw.loader.load(
			'//www.mediawiki.org/w/index.php?title=User:Iniquity/quickEdit-core.css&action=raw&ctype=text/css',
			'text/css'
		);
		// Load JS via mw.loader.load
		mw.loader
			.getScript(
				'//www.mediawiki.org/w/index.php?title=User:Iniquity/quickEdit-core.js&action=raw&ctype=text/javascript'
			)
			.then(
				() => {
					const replayClick = function() {
						setTimeout(function() {
							$editLink.trigger('click');
						}, 0);
					};
					mw.loader.using([ 'oojs-ui-core', 'mediawiki.util' ]).then(replayClick, replayClick);
				},
				error => {
					loaded = false;
					mw.log.error(error && error.message);
				}
			);
	});
})();
