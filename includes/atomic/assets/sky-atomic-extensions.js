/**
 * Sky Addons — runs Sky extension handlers on Elementor V4 (atomic) elements.
 * Spec: .ai/features/atomic-support/02-extensions-spec.md
 *
 * Each extension script exports its handler to window.SkyAddonsAtomic.handlers[id].
 * Front end: settings come from the element's data-sa-atomic attribute (built in PHP).
 * Editor preview: settings are built from the live model with the same map (toLegacy).
 * The handler subclass only swaps where settings come from; the effect code is the legacy one.
 */
(function ($, window, document) {
    'use strict';

    var registry = window.SkyAddonsAtomic = window.SkyAddonsAtomic || { handlers: {} },
        ports = (window.SkyAtomicExtConfig || {}).ports || {},
        cleanups = {
            'floating-effects': function (el) {
                if (window.anime) { window.anime.remove(el); }
                el.style.transform = '';
            },
            'advanced-tooltip': function (el) {
                if (el._tippy) { el._tippy.destroy(); }
            },
            'particles': function (el) {
                $(el).children('.sa-particles-el-wrapper').remove();
            }
        };

    function getPath(obj, key) {
        if (!key) { return obj; }
        return String(key).split('.').reduce(function (o, k) {
            return (o === null || o === undefined) ? undefined : o[k];
        }, obj);
    }

    function escapeHtml(v) {
        return String(v).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    // Tooltip colours: one rule per element in a single <style>, built from validated values
    // only (same pattern as before in PHP; kept here so Elementor's element cache can't drop it).
    var COLOR = /^(#[0-9a-f]{3,8}|rgba?\([0-9.,%\s]+\)|hsla?\([0-9.,%\s]+\)|[a-z]{3,20})$/i,
        tooltipRules = {};

    function tooltipTheme(id, settings) {
        var safeId = String(id).replace(/[^A-Za-z0-9_-]/g, ''),
            bg = String(settings.sa_at_tooltip_bg || '').trim(),
            color = String(settings.sa_at_tooltip_color || '').trim(),
            sel = '.tippy-box[data-theme~="sa-ad-tippy-' + safeId + '"]',
            css = '';

        if (!safeId) { return; }
        if (COLOR.test(bg)) { css += sel + '{background-color:' + bg + '}' + sel + '>.tippy-arrow{color:' + bg + '}'; }
        if (COLOR.test(color)) { css += sel + '{color:' + color + '}'; }
        tooltipRules[safeId] = css;

        var tag = document.getElementById('sky-atomic-tooltip-css');
        if (!tag) {
            tag = document.createElement('style');
            tag.id = 'sky-atomic-tooltip-css';
            document.head.appendChild(tag);
        }
        tag.textContent = Object.keys(tooltipRules).map(function (k) { return tooltipRules[k]; }).join('');
    }

    // Atomic children are not positioned, so the absolute particles canvas would cover them and
    // take every click/hover. Keep it behind the content inside the container (a z-index set in
    // the panel is inline and still wins). Atomic-only selector: classic containers untouched.
    function particlesCss() {
        if (document.getElementById('sky-atomic-particles-css')) { return; }
        var tag = document.createElement('style');
        tag.id = 'sky-atomic-particles-css';
        tag.textContent = '.e-atomic-element.sa-particles-yes{isolation:isolate}' +
            '.e-atomic-element.sa-particles-yes>.sa-particles-el-wrapper{z-index:-1}';
        document.head.appendChild(tag);
    }

    function num(v) {
        return (v === '' || v === null || v === undefined || isNaN(parseFloat(v))) ? '' : parseFloat(v);
    }

    // Same rules as Atomic_Extensions::to_legacy() in PHP. 'editor' rules are editor-only and
    // HTML-escaped: the editor value is not kses'd (the front end gets a kses'd attribute).
    function toLegacy(map, values) {
        var out = {};
        Object.keys(map).forEach(function (legacy) {
            var rule = map[legacy], arg = rule[1];
            switch (rule[0]) {
                case 'editor': out[legacy] = escapeHtml(values[arg] === undefined || values[arg] === null ? '' : values[arg]); break;
                case 'const': out[legacy] = arg; break;
                case 'yes': out[legacy] = values[arg] ? 'yes' : ''; break;
                case 'size': out[legacy] = { unit: 'px', size: num(values[arg]), sizes: [] }; break;
                case 'range': out[legacy] = { unit: 'px', size: '', sizes: { from: num(values[arg[0]]), to: num(values[arg[1]]) } }; break;
                default: out[legacy] = (values[arg] === undefined || values[arg] === null) ? '' : values[arg];
            }
        });
        return out;
    }

    function attach(el, id, portId, settings) {
        var Handler = registry.handlers[portId];
        if (!Handler || !window.elementorFrontend || !elementorFrontend.elementsHandler) { return; }
        if ('advanced-tooltip' === portId) { tooltipTheme(id, settings); }
        if ('particles' === portId) { particlesCss(); }

        var Atomic = Handler.extend({
            getElementSettings: function (key) { return getPath(settings, key); },
            getID: function () { return id; },
            onElementChange: function () {}
        });

        try {
            elementorFrontend.elementsHandler.addHandler(Atomic, { $element: $(el) });
        } catch (e) { /* never break the page */ }
    }

    function addClasses(el, portId) {
        ((ports[portId] || {}).classes || []).forEach(function (c) { el.classList.add(c); });
    }

    /* ------------------------------------------------------------ front end */

    function applyFront(el) {
        if (el.__saAtomic) { return; }
        el.__saAtomic = true;

        var data;
        try { data = JSON.parse(el.getAttribute('data-sa-atomic')); } catch (e) { return; }
        if (!data || typeof data !== 'object') { return; }

        var id = el.getAttribute('data-interaction-id') || '';
        Object.keys(data).forEach(function (portId) {
            attach(el, id, portId, data[portId]);
        });
    }

    function scanFront(root) {
        if (root.nodeType !== 1) { return; }
        if (root.hasAttribute('data-sa-atomic')) { applyFront(root); }
        root.querySelectorAll('[data-sa-atomic]').forEach(applyFront);
    }

    /* ------------------------------------------------------------ editor preview */

    function editorValues(container, port) {
        var values = {};
        Object.keys(port.defaults).forEach(function (key) {
            var v = container.settings && container.settings.get ? container.settings.get(key) : undefined;
            if (v && typeof v.toJSON === 'function') { v = v.toJSON(); }
            if (v && typeof v === 'object' && Object.prototype.hasOwnProperty.call(v, '$$type')) { v = v.value; }
            values[key] = (v === undefined || v === null) ? port.defaults[key] : v;
        });
        return values;
    }

    function applyEditor(el) {
        var editor = window.parent && window.parent.elementor,
            id = el.getAttribute('data-interaction-id'),
            container;

        if (!editor || !id || typeof editor.getContainer !== 'function') { return; }
        try { container = editor.getContainer(id); } catch (e) { return; }
        if (!container || !container.model) { return; }

        var target = container.model.get('elType') === 'widget' ? 'widget' : 'container',
            wanted = {};

        Object.keys(ports).forEach(function (portId) {
            var port = ports[portId];
            if (port.targets.indexOf(target) === -1) { return; }
            var values = editorValues(container, port);
            if (values[port.enable]) { wanted[portId] = toLegacy(port.map, values); }
        });

        var sig = JSON.stringify(wanted);
        if (el.__saAtomicSig === sig) { return; }

        // Settings changed on the same node: undo the old effects first.
        Object.keys(el.__saAtomicPorts || {}).forEach(function (portId) {
            if (cleanups[portId]) { cleanups[portId](el); }
            ((ports[portId] || {}).classes || []).forEach(function (c) { el.classList.remove(c); });
        });

        el.__saAtomicSig = sig;
        el.__saAtomicPorts = wanted;

        Object.keys(wanted).forEach(function (portId) {
            addClasses(el, portId);
            attach(el, id, portId, wanted[portId]);
        });
    }

    function scanEditor() {
        document.querySelectorAll('[data-interaction-id]').forEach(applyEditor);
    }

    /* ------------------------------------------------------------ boot */

    function boot() {
        // Next tick: every extension's own frontend/init callback has exported its handler.
        setTimeout(function () {
            var isEditor = elementorFrontend.isEditMode && elementorFrontend.isEditMode(),
                timer;

            if (isEditor) {
                var rescan = function () {
                    clearTimeout(timer);
                    timer = setTimeout(scanEditor, 300);
                };
                rescan();
                new MutationObserver(rescan).observe(document.body, { childList: true, subtree: true });
                try {
                    window.parent.$e.commands.on('run:after', function (component, command) {
                        if (String(command).indexOf('document/elements/') === 0) { rescan(); }
                    });
                } catch (e) { /* observer still covers re-renders */ }
                return;
            }

            scanFront(document.body);
            // Templates added later (load more, popups, AJAX tabs).
            new MutationObserver(function (records) {
                records.forEach(function (r) {
                    r.addedNodes.forEach(scanFront);
                });
            }).observe(document.body, { childList: true, subtree: true });
        }, 0);
    }

    if (window.elementorFrontend && elementorFrontend.elementsHandler) {
        boot();
    } else {
        $(window).on('elementor/frontend/init', boot);
    }

    registry.toLegacy = toLegacy;
}(jQuery, window, document));
