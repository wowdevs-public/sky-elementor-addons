;(function ($, elementor) {
	'use strict';

	function parsePageFromHref(href) {
		if (!href) {
			return 1;
		}

		var match = href.match(/\/page\/(\d+)(?:\/|$|\?|#)/) || href.match(/[?&](?:paged|page)=(\d+)/);
		var page  = match ? parseInt(match[1], 10) : 1;

		return page > 0 ? page : 1;
	}

	// Slugs of non-Latin terms are stored percent-encoded; the URL should hold the readable text.
	function decodeSlug(slug) {
		try {
			return decodeURIComponent(slug || '');
		} catch (e) {
			return slug || '';
		}
	}

	var widgetLoopGrid = function ($scope, $) {
		var $filter = $scope.find('.sa-loop-grid-filter').first();
		var $grid   = $scope.find('.sa-loop-grid').first();

		if (!$filter.length || !$grid.length) {
			return;
		}

		var elementId = $scope.data('id');
		var $toggle   = $filter.children('.sa-loop-grid-filter-toggle');

		// ── Visible limit (per device via the --sa-lgf-limit CSS var) ─────────
		function readLimit() {
			var value = parseInt(window.getComputedStyle($filter[0]).getPropertyValue('--sa-lgf-limit'), 10);
			return value > 0 ? value : 0;
		}

		function updateToggleText() {
			if (!$toggle.length) {
				return;
			}

			var expanded = $filter.hasClass('is-expanded');
			var hidden   = $filter.children('.sa-loop-grid-filter-item.sa-is-collapsed').length;
			var text     = expanded
				? ($toggle.attr('data-less') || '')
				: ($toggle.attr('data-more') || '').split('{count}').join(String(hidden));

			$toggle.attr('aria-expanded', expanded ? 'true' : 'false').text(text);
		}

		function applyLimit() {
			var limit  = readLimit();
			var hidden = 0;

			// "All" (data-term 0) and the active tab never collapse.
			$filter.children('.sa-loop-grid-filter-item').not('[data-term="0"]').each(function (index) {
				var collapse = limit > 0 && index >= limit && !$(this).hasClass('is-active');
				$(this).toggleClass('sa-is-collapsed', collapse);
				hidden += collapse ? 1 : 0;
			});

			$toggle.toggleClass('sa-is-hidden', 0 === hidden);
			updateToggleText();
		}

		function toggleMore() {
			$filter.toggleClass('is-expanded');
			updateToggleText();
		}

		$filter
			.off('.saLoopGridToggle')
			.on('click.saLoopGridToggle', '.sa-loop-grid-filter-toggle', toggleMore)
			.on('keydown.saLoopGridToggle', '.sa-loop-grid-filter-toggle', function (e) {
				if ('Enter' === e.key || ' ' === e.key) {
					e.preventDefault();
					toggleMore();
				}
			});

		var resizeTimer = null;
		var resizeNs    = 'resize.saLoopGrid' + elementId;

		$(window).off(resizeNs).on(resizeNs, function () {
			clearTimeout(resizeTimer);
			resizeTimer = setTimeout(applyLimit, 150);
		});

		applyLimit();

		if (window.elementorFrontend && elementorFrontend.isEditMode()) {
			return;
		}

		// ── AJAX filtering ────────────────────────────────────────────────────
		var settings = $filter.data('settings');
		var postId   = $scope.closest('[data-elementor-id]').data('elementor-id');

		if (!settings || !settings.ajaxUrl || !postId || !elementId) {
			return;
		}

		var urlKey      = settings.urlKey || '';
		var defaultTerm = parseInt(settings.defaultTerm, 10) || 0;
		var $initial    = $filter.children('.sa-loop-grid-filter-item.is-active').first();
		var activeTerm  = $initial.length ? (parseInt($initial.attr('data-term'), 10) || 0) : 0;
		var currentXhr  = null;
		// Own pagination only: a Loop Grid inside the loop template prints its own list.
		var paginationSel = '.sa-post-pagination[data-widget-id="' + elementId + '"]';

		function setActiveButton($btn) {
			$filter.children('.sa-loop-grid-filter-item').removeClass('is-active').attr('aria-pressed', 'false');
			$btn.addClass('is-active').attr('aria-pressed', 'true');
			applyLimit();
		}

		function findTab(termId) {
			return $filter.children('.sa-loop-grid-filter-item').filter(function () {
				return (parseInt($(this).attr('data-term'), 10) || 0) === termId;
			}).first();
		}

		// Compare values, never build a selector from URL text.
		function findTabBySlug(slug) {
			return $filter.children('.sa-loop-grid-filter-item').filter(function () {
				return decodeSlug($(this).attr('data-slug')) === slug;
			}).first();
		}

		function pushUrl($btn) {
			if (!urlKey || !window.history || !window.history.pushState || !window.URL) {
				return;
			}

			var termId = parseInt($btn.attr('data-term'), 10) || 0;
			var url    = new URL(window.location.href);

			if (termId === defaultTerm) {
				url.searchParams.delete(urlKey);
			} else {
				// "All" while a Default Tab exists → empty value.
				url.searchParams.set(urlKey, 0 === termId ? '' : decodeSlug($btn.attr('data-slug')));
			}

			window.history.pushState({ saLoopGrid: elementId }, '', url.toString());
		}

		function loadPage(termId, page, $prevBtn, prevTerm) {
			if (currentXhr) {
				currentXhr.abort();
			}

			$grid.addClass('is-loading').attr('aria-busy', 'true');

			var xhr = $.ajax({
				url: settings.ajaxUrl,
				method: 'POST',
				dataType: 'json',
				data: {
					action: 'sky_addons_loop_grid_filter',
					post_id: postId,
					element_id: elementId,
					term_id: termId,
					page: page
				}
			});

			currentXhr = xhr;

			function restore() {
				if ($prevBtn && $prevBtn.length) {
					activeTerm = prevTerm;
					setActiveButton($prevBtn);
				}
			}

			xhr.done(function (res) {
				if (!res || !res.success || !res.data) {
					restore();
					return;
				}

				$grid.html(res.data.html || '');
				$scope.find(paginationSel).remove();

				if (res.data.pagination) {
					$grid.after(res.data.pagination);
				}

				if (window.elementorFrontend && elementorFrontend.elementsHandler) {
					$grid.find('.elementor-element').each(function () {
						elementorFrontend.elementsHandler.runReadyTrigger($(this));
					});
				}

				var rect = $filter[0].getBoundingClientRect();
				if (rect.top < 0) {
					$filter[0].scrollIntoView({ behavior: 'smooth', block: 'start' });
				}
			}).fail(function (_jqXhr, status) {
				if ('abort' !== status) {
					restore();
				}
			}).always(function () {
				if (currentXhr !== xhr) {
					return;
				}

				currentXhr = null;
				$grid.removeClass('is-loading').removeAttr('aria-busy');
			});
		}

		function activateItem($btn, fromHistory) {
			if (!$btn.length) {
				return;
			}

			var termId = parseInt($btn.attr('data-term'), 10) || 0;

			if (termId === activeTerm && $btn.hasClass('is-active')) {
				return;
			}

			var $prevBtn = $filter.children('.sa-loop-grid-filter-item.is-active');
			var prevTerm = activeTerm;

			activeTerm = termId;
			setActiveButton($btn);

			if (!fromHistory) {
				pushUrl($btn);
			}

			loadPage(termId, 1, $prevBtn, prevTerm);
		}

		$filter
			.off('.saLoopGridFilter')
			.on('click.saLoopGridFilter', '.sa-loop-grid-filter-item', function () {
				activateItem($(this), false);
			})
			.on('keydown.saLoopGridFilter', '.sa-loop-grid-filter-item', function (e) {
				if ('Enter' === e.key || ' ' === e.key) {
					e.preventDefault();
					activateItem($(this), false);
				}
			});

		$scope
			.off('click.saLoopGridFilter')
			.on('click.saLoopGridFilter', paginationSel + ' a', function (e) {
				e.preventDefault();
				var page = parsePageFromHref($(this).attr('href'));
				loadPage(activeTerm, page, null, activeTerm);
			});

		if (urlKey) {
			var popNs = 'popstate.saLoopGrid' + elementId;

			$(window).off(popNs).on(popNs, function () {
				var value = new URL(window.location.href).searchParams.get(urlKey);
				var $btn  = null === value ? findTab(defaultTerm) : findTabBySlug(value);

				activateItem($btn.length ? $btn : findTab(defaultTerm), true);
			});
		}
	};

	jQuery(window).on('elementor/frontend/init', function () {
		elementorFrontend.hooks.addAction('frontend/element_ready/sky-loop-grid.default', widgetLoopGrid);
	});

}(jQuery, window.elementorFrontend));
