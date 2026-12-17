;
(function ($) {
    var $window = $(window);

    var debounce = function (func, wait, immediate) {
        var timeout;
        return function () {
            var context = this,
                args = arguments;
            var callNow = immediate && !timeout;
            clearTimeout(timeout);
            timeout = setTimeout(function () {
                timeout = null;
                if (!immediate) {
                    func.apply(context, args);
                }
            }, wait);
            if (callNow) {
                func.apply(context, args);
            }
        };
    };

    // 'easeInOutQuint' -> 'inOutQuint', the anime.js 5 name.
    var easeName = function (value) {
        return /^ease(InOut|OutIn|In|Out)[A-Z][a-z]+$/.test(value)
            ? value.charAt(4).toLowerCase() + value.slice(5)
            : 'inOutQuint';
    };

    /**
     * Covers an element with colored layers, then uncovers it.
     * Based on RevealFx by Codrops (https://tympanus.net/codrops/, MIT License), with layers.
     */
    var RevealFx = function (el, options) {
        this.el = el;
        this.options = options;
        this.revealLayers = [];
        this._layout();
    };

    RevealFx.prototype._layout = function () {
        var settings = this.options.revealSettings,
            count = this.options.layers,
            size = 100 / count,
            isColumn = 'tb' === settings.direction || 'bt' === settings.direction,
            position = window.getComputedStyle(this.el).position;

        if (['fixed', 'absolute', 'relative'].indexOf(position) === -1) {
            this.el.style.position = 'relative';
        }

        this.content = document.createElement('div');
        this.content.className = 'block-revealer__content';
        this.content.innerHTML = this.el.innerHTML;
        if (this.options.isContentHidden) {
            this.content.style.opacity = 0;
        }

        this.el.innerHTML = '';
        this.el.appendChild(this.content);
        this.el.classList.add('block-revealer');

        for (var i = 0; i < count; i++) {
            var layer = document.createElement('div');
            layer.className = 'block-revealer__element';
            Object.assign(layer.style, {
                position: 'absolute',
                top: isColumn ? '0%' : (i * size) + '%',
                left: isColumn ? (i * size) + '%' : '0%',
                width: isColumn ? size + '%' : '100%',
                height: isColumn ? '100%' : (size + 0.5) + '%',
                color: '#fff',
                backgroundColor: settings.bgColors[i] || '#111111',
                opacity: 0,
                pointerEvents: 'none',
                zIndex: 0
            });
            this.revealLayers.push(layer);
            this.el.appendChild(layer);
        }
    };

    RevealFx.prototype.reveal = function () {
        var anime = window.SkyAddonsAnime,
            self = this,
            settings = this.options.revealSettings,
            layers = this.revealLayers,
            origins = {
                lr: ['0 50%', '100% 50%'],
                rl: ['100% 50%', '0 50%'],
                tb: ['50% 0', '50% 100%'],
                bt: ['50% 100%', '50% 0']
            },
            origin = origins[settings.direction] || origins.lr,
            axis = 'tb' === settings.direction || 'bt' === settings.direction ? 'scaleY' : 'scaleX';

        if (this.isAnimating) {
            return;
        }

        // Never leave the content hidden when the library is missing.
        if (!anime) {
            settings.onHalfway(this.content);
            return;
        }

        this.isAnimating = true;

        var play = function (from, to, onComplete) {
            var options = {
                duration: settings.duration,
                delay: anime.stagger(settings.delay),
                ease: easeName(settings.easing),
                onComplete: onComplete
            };
            options[axis] = { from: from, to: to };
            anime.animate(layers, options);
        };

        layers.forEach(function (layer) {
            layer.style.transformOrigin = origin[0];
            layer.style.opacity = 1;
        });

        play(0, 1, function () {
            layers.forEach(function (layer) {
                layer.style.transformOrigin = origin[1];
            });
            settings.onHalfway(self.content);
            play(1, settings.coverArea / 100, function () {
                self.isAnimating = false;
            });
        });
    };

    $window.on('elementor/frontend/init', function () {
        var ModuleHandler = elementorModules.frontend.handlers.Base,
            RevealEffects;

        RevealEffects = ModuleHandler.extend({

            bindEvents: function () {
                this._cleanup();
                this.run();
            },

            getDefaultSettings: function () {
                return {
                    direction: 'lr',
                    easing: 'easeInOutQuint',
                    duration: 600,
                    delay: 100,
                    bgColors: ['#111'],
                    coverArea: 0
                };
            },

            settings: function (key) {
                return this.getElementSettings('sa_reveal_fx_' + key);
            },

            onElementChange: debounce(function (prop) {
                if (prop.indexOf('sa_reveal_fx') !== -1) {
                    this._cleanup();
                    this.run();
                }
            }, 400),

            _cleanup: function () {
                var instances = this._revealInstances;
                if (!instances || !instances.length) {
                    return;
                }
                instances.forEach(function (inst) {
                    var el = inst.el;
                    if (el && inst.content && el.parentNode) {
                        el.innerHTML = inst.content.innerHTML;
                        el.classList.remove('block-revealer');
                    }
                });
                this._revealInstances = [];
            },

            run: function () {
                var self = this,
                    options = this.getDefaultSettings(),
                    elementID = this.getID(),
                    element = this.$element.get(0);

                if (this.settings('enable') !== 'yes') {
                    return;
                }

                if (this.$element.hasClass('elementor-widget')) {
                    // Use the handler's own element, never a selector built from the saved ID.
                    element = this.$element.get(0);
                }

                if (!element) {
                    return;
                }

                if (this.settings('direction')) {
                    options.direction = this.settings('direction');
                }

                var bgColors = this.settings('bg_colors');
                if (bgColors) {
                    var parsed = bgColors.split(/[ ,]+/).filter(Boolean);
                    if (parsed.length) {
                        options.bgColors = parsed;
                    }
                }

                options.duration = parseInt(this.settings('duration.size'), 10) || options.duration;
                options.delay    = parseInt(this.settings('delay.size'), 10)    || options.delay;

                if (this.settings('easing')) {
                    options.easing = this.settings('easing');
                }

                options.onHalfway = function (contentEl) {
                    contentEl.style.opacity = 1;
                };

                // backward-compat: layers was NUMBER (plain int), now SLIDER ({size, unit})
                var layers = parseInt(this.settings('layers.size'), 10) || parseInt(this.settings('layers'), 10) || 1;

                var coverAreaRaw = parseInt(this.settings('cover_area'), 10);
                if (!isNaN(coverAreaRaw)) {
                    options.coverArea = coverAreaRaw;
                }

                var contentHidden = this.settings('content_show') !== 'yes';
                var isLoop        = this.settings('loop') === 'yes';
                var thresholdRaw  = parseInt(this.settings('threshold.size'), 10);
                var threshold     = (thresholdRaw > 0 && thresholdRaw <= 100) ? thresholdRaw / 100 : 0.8;

                var targets = $(element);
                if (this.settings('select_type') === 'custom') {
                    var selector = this.settings('selector');
                    if (selector && selector.length) {
                        targets = $(element).find(selector);
                    }
                }

                if (!targets.length) {
                    return;
                }

                self._revealInstances = [];

                targets.each(function () {
                    var el = this;
                    var revealerEffect = new RevealFx(el, {
                        layers: layers,
                        isContentHidden: contentHidden,
                        revealSettings: options
                    });
                    self._revealInstances.push(revealerEffect);

                    skyAddonsObserver(el, function () {
                        revealerEffect.reveal();
                    }, {
                        rootMargin: '0px',
                        threshold: threshold,
                        loop: isLoop
                    });
                });
            }
        });

        elementorFrontend.hooks.addAction('frontend/element_ready/widget', function ($scope) {
            elementorFrontend.elementsHandler.addHandler(RevealEffects, { $element: $scope });
        });
        elementorFrontend.hooks.addAction('frontend/element_ready/section', function ($scope) {
            elementorFrontend.elementsHandler.addHandler(RevealEffects, { $element: $scope });
        });
        elementorFrontend.hooks.addAction('frontend/element_ready/container', function ($scope) {
            elementorFrontend.elementsHandler.addHandler(RevealEffects, { $element: $scope });
        });
    });

}(jQuery));
