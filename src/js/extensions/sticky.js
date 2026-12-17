; (function ($) {
    'use strict';

    /**
     * Sticky extension (UIKit-style engine — no library, no GSAP).
     *
     * On stick: the element goes `position: fixed` and a **placeholder** of the exact same
     * size takes its slot, so surrounding content never jumps. One rAF-throttled scroll/resize
     * loop keeps it aligned. Features: stick to Top or Bottom, "Stick Until" push-out,
     * Hide on Scroll Down (smart header), styles after a scroll distance,
     * anchor-link offset. The entrance animation is CSS (printed by the module). Stuck-state styling is pure CSS via the `.sa-stuck` class.
     *
     * Automatic (no controls): WP admin bar offset, absolute (transparent) headers keep
     * overlaying the page, the element stays visible while focused or while a menu inside it
     * is open, and prefers-reduced-motion drops the motion. Frontend only — fixing in the
     * edit canvas would trap the element.
     */
    $(window).on('elementor/frontend/init', function () {

        if (typeof elementorModules === 'undefined' || elementorFrontend.isEditMode()) { return; }

        var EASE = 'cubic-bezier(.4, 0, .2, 1)',
            TOLERANCE = 8, // px travelled in one direction before Hide on Scroll Down flips.
            PROPS = ['transform', 'background-color', 'box-shadow', 'padding', 'min-height', 'border-radius', 'backdrop-filter'],
            bp = { mobile: 767, tablet: 1024 };

        try {
            var r = elementorFrontend.config.responsive.breakpoints;
            bp.mobile = parseInt(r.mobile.value, 10) || bp.mobile;
            bp.tablet = parseInt(r.tablet.value, 10) || bp.tablet;
        } catch (e) { }

        var Sticky = elementorModules.frontend.handlers.Base.extend({

            bindEvents: function () {
                var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

                this._el = this.$element[0];
                this._until = this.resolveUntil();
                this._pos = this.setting('stick_to') || 'top';
                this._scrollUp = 'yes' === this.setting('scroll_up');
                this._anchor = 'top' === this._pos && 'yes' === this.setting('anchor_offset');
                this._offMobile = 'yes' === this.setting('disable_mobile');
                this._offTablet = 'yes' === this.setting('disable_tablet');
                this._styleAfter = this.size('style_after', 0);
                this._duration = reduce ? 0 : this.size('duration', 400);
                this._offset = this.size('offset', 0);
                this._bar = this.adminBar();
                this.clearAdminBar();
                this._lastY = window.pageYOffset;
                this._lastW = window.innerWidth;
                this._delta = 0;
                this._ticking = false;
                this._stuck = false;
                this._hidden = false;

                this._onScroll = this.onScroll.bind(this);
                this._onResize = this.onResize.bind(this);
                this._onFocus = this.setHidden.bind(this, false);
                window.addEventListener('scroll', this._onScroll, { passive: true });
                window.addEventListener('resize', this._onResize);
                this._el.addEventListener('focusin', this._onFocus);
                this._quiet = true; // Already stuck on page load → no entrance.
                this.update();
            },

            unbindEvents: function () {
                window.removeEventListener('scroll', this._onScroll);
                window.removeEventListener('resize', this._onResize);
                this._el.removeEventListener('focusin', this._onFocus);
                this.unstick(true);
                if (this._overlay) { this._overlay.style.marginTop = ''; }
            },

            setting: function (key) { return this.getElementSettings('sa_sticky_' + key); },

            // Slider value → number, or the fallback when it is empty.
            size: function (key, fallback) {
                var v = this.setting(key),
                    n = v ? parseFloat(v.size) : NaN;
                return isNaN(n) ? fallback : n;
            },

            // Bare ID → element. Respects a typed #/. selector too. Null if not found.
            resolveUntil: function () {
                var raw = (this.setting('until') || '').trim();
                if (!raw) { return null; }
                try { return document.querySelector(/^[#.]/.test(raw) ? raw : '#' + raw); } catch (e) { return null; }
            },

            // Height of the WP admin bar while it is pinned (below 600px it scrolls away).
            adminBar: function () {
                var bar = document.getElementById('wpadminbar');
                return (bar && 'top' === this._pos && 'fixed' === getComputedStyle(bar).position) ? bar.offsetHeight : 0;
            },

            // Overlay header: an absolute parent sits at the very top of the page, so for logged-in
            // users the WP admin bar covers it (Elementor doesn't offset absolute elements). Push
            // that parent down by exactly the overlap. No admin bar (visitors) → nothing happens.
            clearAdminBar: function () {
                var bar = document.getElementById('wpadminbar');
                if (!bar || 'top' !== this._pos) { return; }
                for (var p = this._el.parentElement; p && p !== document.body; p = p.parentElement) {
                    if ('absolute' !== getComputedStyle(p).position) { continue; }
                    p.style.marginTop = '';
                    var overlap = bar.offsetHeight - (p.getBoundingClientRect().top + window.pageYOffset);
                    if (overlap > 0) {
                        p.style.marginTop = overlap + 'px';
                        this._overlay = p;
                    }
                    return;
                }
            },

            // Sticky allowed at the current viewport width (per the device toggles).
            enabled: function () {
                var w = window.innerWidth;
                return w <= bp.mobile ? !this._offMobile : (w > bp.tablet || !this._offTablet);
            },

            onScroll: function () {
                if (this._ticking) { return; }
                this._ticking = true;
                var self = this;
                window.requestAnimationFrame(function () {
                    self.update();
                    self._ticking = false;
                });
            },

            // A width change (rotation, window resize) can change the element's natural size,
            // so measure it again from scratch. Height-only resizes (mobile URL bar) just re-align.
            onResize: function () {
                if (window.innerWidth !== this._lastW) {
                    this._lastW = window.innerWidth;
                    this._bar = this.adminBar();
                    this.unstick(true);
                    this.clearAdminBar();
                    this._quiet = true; // Re-stick after re-measuring → no entrance.
                }
                this.onScroll();
            },

            // Off-screen transform used by Hide on Scroll Down. Clears the offset/admin bar plus
            // room for a box shadow.
            hiddenTransform: function () {
                var gap = this._offset + this._bar + 50;
                return 'bottom' === this._pos ? 'translateY(calc(100% + ' + gap + 'px))' : 'translateY(calc(-100% - ' + gap + 'px))';
            },

            transition: function (props) {
                if (!this._duration) { return 'none'; }
                var timing = ' ' + this._duration + 'ms ' + EASE;
                return props.map(function (prop) { return prop + timing; }).join(', ');
            },

            stick: function () {
                window.clearTimeout(this._settle);
                var el = this._el,
                    r = el.getBoundingClientRect(),
                    cs = getComputedStyle(el),
                    ph = document.createElement('div');

                ph.className = 'sa-sticky-placeholder';
                ph.style.width = r.width + 'px';
                ph.style.height = r.height + 'px';
                ph.style.margin = cs.margin;
                if ('absolute' === cs.position) {
                    // Overlay (transparent) header: it never took up space, so neither may the
                    // placeholder — park it on the same spot, out of flow.
                    ph.style.position = 'absolute';
                    ph.style.top = cs.top;
                    ph.style.left = cs.left;
                    ph.style.pointerEvents = 'none';
                } else {
                    ph.style.flex = '0 0 auto';
                    // Placement, not just size. Going fixed takes the element out of flow, so in a
                    // grid parent the placeholder is what holds its cell — and an auto-placed
                    // placeholder does not land in the cell an explicitly placed element had, which
                    // shunts every following item into the wrong track. `order` does the same job
                    // for a flex parent that reorders its children.
                    ph.style.gridArea = cs.gridArea;
                    ph.style.order = cs.order;
                }
                el.parentNode.insertBefore(ph, el);
                this._ph = ph;

                el.style.position = 'fixed';
                el.style.margin = '0';
                el.style.zIndex = this.setting('zindex') || 99;
                el.style.transition = this.transition(PROPS);
                // A boxed container pads its inner wrapper (via inherited variables), so that
                // wrapper eases the shrink, not the element itself.
                this._inner = el.querySelector(':scope > .e-con-inner');
                if (this._inner) { this._inner.style.transition = this.transition(['padding']); }
                this._stuck = true;
                this._hidden = this._styled = false;
                this._delta = 0;
                this._css = {};
                if (this._anchor) { this._spPrev = document.documentElement.style.scrollPaddingTop; }

                // Entrance animation is CSS (keyframes on this class). Not on page load.
                if (!this._quiet) { el.classList.add('sa-sticky-in'); }
            },

            // Scroll-driven unstick keeps the transition alive for one duration, so the stuck
            // styles (padding, background, radius…) ease back instead of snapping — no logo jump.
            // `instant` (resize, teardown) resets at once because it re-measures from scratch.
            unstick: function (instant) {
                if (!this._stuck) { return; }
                var el = this._el,
                    inner = this._inner,
                    clear = function () {
                        el.style.transition = '';
                        if (inner) { inner.style.transition = ''; }
                    };

                ['position', 'top', 'bottom', 'left', 'width', 'margin', 'zIndex', 'transform'].forEach(function (prop) {
                    el.style[prop] = '';
                });
                el.classList.remove('sa-stuck', 'sa-sticky-in');

                window.clearTimeout(this._settle);
                if (instant || !this._duration) { clear(); }
                else { this._settle = window.setTimeout(clear, this._duration); }

                this._ph.parentNode.removeChild(this._ph);
                if (this._anchor) {
                    document.documentElement.style.scrollPaddingTop = this._spPrev || '';
                    this._spVal = null;
                }
                this._ph = this._inner = null;
                this._stuck = this._hidden = this._styled = false;
            },

            setHidden: function (hide) {
                if (!this._stuck || hide === this._hidden) { return; }
                this._hidden = hide;
                this._el.style.transform = hide ? this.hiddenTransform() : '';
            },

            // Hide on Scroll Down: out while scrolling down, back in on the first scroll up.
            applyScrollDirection: function (y, h) {
                var el = this._el,
                    dy = y - this._lastY;

                // Rubber-band overscroll at either end (iOS/macOS) reverses on its own — ignore it.
                if (!dy || y < 0 || y > document.documentElement.scrollHeight - window.innerHeight) { return; }

                // Count travel in one direction; a reversal restarts the count (no jitter).
                this._delta = (dy > 0) === (this._delta > 0) ? this._delta + dy : dy;
                if (Math.abs(this._delta) < TOLERANCE) { return; }

                if (this._delta < 0) { this.setHidden(false); return; }

                // Scrolling down: only once it is a full height past the stick point (no flash
                // right after sticking), and never while the visitor is using it — keyboard
                // focus inside, or an open menu/dropdown (any aria-expanded toggle).
                if ('bottom' === this._pos || y - this._stickY > h) {
                    this.setHidden(!el.matches(':focus-within') && !el.querySelector('[aria-expanded="true"]'));
                }
            },

            position: function (y) {
                var el = this._el,
                    base = this._offset + this._bar,
                    toBottom = 'bottom' === this._pos,
                    vh = window.innerHeight,
                    refRect = (this._stuck ? this._ph : el).getBoundingClientRect(),
                    shouldStick = toBottom ? (refRect.bottom >= vh - base) : (refRect.top <= base);

                if (!shouldStick) { this.unstick(); return; }

                var fresh = !this._stuck;
                if (fresh) {
                    // Scroll position where it stuck — style/hide distances count from here.
                    this._stickY = Math.max(0, y + (toBottom ? refRect.bottom - vh + base : refRect.top - base));
                    this.stick();
                }

                // Reads first, then writes (one layout per frame). While stuck, refRect already
                // is the placeholder; height is only measured when something needs it.
                var box = fresh ? this._ph.getBoundingClientRect() : refRect,
                    h = (this._until || this._anchor || this._scrollUp) ? el.offsetHeight : 0,
                    // An element that starts above the offset line (a header at the very top)
                    // begins at its natural spot and glides to the line — no jump on load.
                    top = Math.min(base, refRect.top + 2 * y);

                // Stick Until push-out: when the target nears the sticky line, ride it up.
                if (!toBottom && this._until) {
                    top = Math.min(top, this._until.getBoundingClientRect().top - h);
                }
                if (this._scrollUp) { this.applyScrollDirection(y, h); }

                this.css('left', box.left + 'px');
                this.css('width', box.width + 'px');
                this.css('top', toBottom ? 'auto' : top + 'px');
                this.css('bottom', toBottom ? base + 'px' : 'auto');

                // Keep in-page #links from landing behind the element (native scroll-padding).
                if (this._anchor) {
                    var pad = Math.round(base + h) + 'px';
                    if (pad !== this._spVal) { document.documentElement.style.scrollPaddingTop = this._spVal = pad; }
                }

                var styled = toBottom || y - this._stickY > this._styleAfter;
                if (styled !== this._styled) {
                    this._styled = styled;
                    el.classList.toggle('sa-stuck', styled);
                }
            },

            // Inline style write, skipped when the value did not change since the last frame.
            css: function (prop, value) {
                if (this._css[prop] !== value) { this._el.style[prop] = this._css[prop] = value; }
            },

            update: function () {
                var y = window.pageYOffset;

                if (this.enabled()) { this.position(y); }
                else { this.unstick(); }

                this._lastY = y;
                this._quiet = false;
            }
        });

        // Only sticky elements get the engine — everything else is skipped without a handler.
        ['container', 'widget'].forEach(function (name) {
            elementorFrontend.hooks.addAction('frontend/element_ready/' + name, function ($scope) {
                var s = $scope.data('settings');
                if (s && 'yes' === s.sa_sticky_enable) {
                    elementorFrontend.elementsHandler.addHandler(Sticky, { $element: $scope });
                }
            });
        });
    });

}(jQuery));
