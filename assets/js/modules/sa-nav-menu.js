;(function ($, elementor) {
    'use strict';

(function ($) {
  // Not `bdkoderMenu`: that name is Pro's copy of this script, see widgetNavMenu.
  $.fn.saNavMenu = function (options) {

    //plugin's default options
    var defaults = {
      animationSpeed: 'fast', //slow, medium, fast
    };

    //Variables
    var options = $.extend(defaults, options),
      opt = options,
      $animationSpeed = opt.animationSpeed,
      $bdkoderMenu = $(this);

    // Initilizing — scope to real submenus only, never template content uls
    $bdkoderMenu.find('ul.sky-nav-menu-dropdown-nav').addClass("sub-menu");
    $bdkoderMenu.find('ul.sky-nav-menu-dropdown-nav, .sky-nav-mega-menu-panel').siblings('a').append(`<span class="sa-arrow"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-4">
                              <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5"></path>
                          </svg></span>`);

    // Line the panel up with the header's own container instead of with the nav.
    // The nav is only as wide as the column the widget sits in — often a fraction
    // of the header — so `full` can't produce a panel that matches the logo/menu
    // row. The container that has to be matched is not a positioned ancestor, so
    // its box is measured and applied inline. Outermost container wins, and its
    // `.e-con-inner` is preferred, since that is the boxed content width.
    function alignPanelToContainer($li, $panel) {
      var $target = $li.parents('.e-con').last();

      if ($target.length && $target.children('.e-con-inner').length) {
        $target = $target.children('.e-con-inner').first();
      }

      if (!$target.length) {
        $target = $li.closest('.sky-nav-menu-wrapper');
      }

      if (!$target.length) {
        return;
      }

      var target = $target[0].getBoundingClientRect(),
        origin = ($panel[0].offsetParent || $li[0]).getBoundingClientRect();

      $panel.css({
        left: Math.round(target.left - origin.left) + 'px',
        width: Math.round(target.width) + 'px'
      });
    }

    // A dropdown-layout panel hangs off its item's left edge, so a wide panel on a
    // right-hand item overshoots the viewport. Measure once it is on screen and,
    // if it does, flip it to hang off the item's right edge instead. Only the
    // dropdown layout can overshoot — `center` and `full` position themselves.
    function keepPanelOnScreen($li) {
      var $panel = $li.children('.sky-nav-mega-menu-panel');

      if (!$panel.length) {
        return;
      }

      if ($li.hasClass('sky-mega-container')) {
        alignPanelToContainer($li, $panel);
        return;
      }

      if (!$li.hasClass('sky-mega-dropdown')) {
        return;
      }

      $panel.removeClass('sky-mega-flip').css('maxWidth', '');

      if ($panel[0].getBoundingClientRect().right <= window.innerWidth - 8) {
        return;
      }

      $panel.addClass('sky-mega-flip');

      // Flipped, a panel wider than the room to the item's left now overshoots the
      // other edge. Trim it to what is actually there rather than pick a side to
      // clip against.
      var flipped = $panel[0].getBoundingClientRect();

      if (flipped.left < 8) {
        $panel.css('maxWidth', Math.round(flipped.right - 8) + 'px');
      }
    }

    // Main function
    return this.each(function () {
      // Function for Horizontal menu on mouseenter
      $bdkoderMenu.on('mouseover', '> li a', function () {
        if ($bdkoderMenu.hasClass('collapse') === true) {
          return false;
        }
        // Ignore links inside a mega template panel — leave template widgets alone
        if ($(this).closest('.sky-nav-mega-menu-panel').length) {
          return;
        }
        $(this).off('click', '> li a');
        // Dropdowns ship with `hidden` so they can't paint before the stylesheet
        // lands; it comes off while open and goes back on when closed.
        $(this).parent('li').siblings().children('.sub-menu').stop(true, true).slideUp($animationSpeed).removeClass('slide').removeAttr('style').attr('hidden', 'hidden').stop();
        $(this).parent().addClass('menu-active').children('.sub-menu').removeAttr('hidden').slideDown($animationSpeed).addClass('slide');
        keepPanelOnScreen($(this).parent());
        return;
      });
      $bdkoderMenu.on('mouseleave', 'li', function () {
        if ($bdkoderMenu.hasClass('collapse') === true) {
          return false;
        }
        // Ignore list items inside a mega template panel
        if ($(this).closest('.sky-nav-mega-menu-panel').length) {
          return;
        }
        $(this).off('click', '> li a');
        $(this).removeClass('menu-active');
        $(this).children('.sub-menu').stop(true, true).slideUp($animationSpeed).removeClass('slide').removeAttr('style').attr('hidden', 'hidden');
        return;
      });
      //End of Horizontal menu function

    });
    //End of Main function
  }
})(jQuery);

// Offcanvas Accordion Object
const OffcanvasAccordion = {

  init: function ($scope, $id) {
    this.$scope = $scope;
    this.$menu = $scope.find('.sa-offcanvas');
    this.modalId = $id + '-offcanvas';

    if (!this.$menu.length) return;

    this.addArrowIcons();
    this.bindEvents();
    this.bindModalEvents();
    this.initStates();
  },

  addArrowIcons: function () {
    const arrowSvg = `<span class="sa-arrow">
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-4">
        <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5"></path>
      </svg>
    </span>`;

   this.$scope.find('.sa-offcanvas-wrapper ul.sky-nav-menu-dropdown-nav, .sa-offcanvas-wrapper .sky-nav-mega-menu-panel').siblings('a').append(arrowSvg);
  },

  bindEvents: function () {
    // Arrow click for accordion toggle
    this.$menu.on('click', '.sky-nav-menu-parent > a .sa-arrow', (e) => {
      if ($(e.target).closest('.sky-nav-mega-menu-panel').length) return;
      e.preventDefault();
      e.stopPropagation();
      this.toggleAccordion($(e.target));
    });

    // Text click for navigation or accordion
    this.$menu.on('click', '.sky-nav-menu-parent > a', (e) => {
      if ($(e.target).closest('.sa-arrow').length) return;
      if ($(e.target).closest('.sky-nav-mega-menu-panel').length) return;

      const href = $(e.currentTarget).attr('href');
      if (!href || href === '#') {
        e.preventDefault();
        this.toggleAccordion($(e.currentTarget));
      }
    });

    // Prevent submenu clicks from bubbling
    this.$menu.on('click', '.sky-nav-menu-dropdown-nav', (e) => {
      e.stopPropagation();
    });
  },

  bindModalEvents: function() {
      // Open modal when clicking hamburger button
      $(document).on('click', '.sa-hb-btn', function(e) {
          e.preventDefault();
          const modalId = $(this).data('modal-id');
          OffcanvasAccordion.openModal(modalId);
      });

      // Close modal when clicking close button
      $(document).on('click', '.sa-hb-btn-close', function(e) {
          e.preventDefault();
          const modalId = $(this).data('modal-id');
          OffcanvasAccordion.closeModal(modalId);
      });

      // Close modal when clicking overlay
      $(document).on('click', '.sky-offcanvas-overlay', function(e) {
          e.preventDefault();
          // The overlay is no longer nested inside the panel, so closest('[id]') would
          // walk past it to whatever ancestor happens to carry an id.
          const modalId = $(this).data('modal-id');
          OffcanvasAccordion.closeModal(modalId);
      });

      // ESC key to close modal
      $(document).on('keydown', function(e) {
          if (e.key === 'Escape') {
              const $openModal = $('.sa-offcanvas-wrapper.active');
              if ($openModal.length) {
                  const modalId = $openModal.attr('id');
                  OffcanvasAccordion.closeModal(modalId);
              }
          }
      });
  },

  openModal: function(modalId) {
      const $modal = $('#' + modalId);
      if ($modal.length) {
          // The wrapper ships with `hidden` so it can't paint before the
          // stylesheet lands. Drop it while open so assistive tech reading the
          // attribute doesn't see a live dialog marked hidden.
          $modal.removeAttr('hidden');
          $modal.addClass('active');
          $('.sa-hb-btn[data-modal-id="' + modalId + '"]').attr('aria-expanded', 'true');
          $('body').addClass('sky-offcanvas-open').css('overflow', 'hidden');
      }
  },

  closeModal: function(modalId) {
      const $modal = $('#' + modalId);
      if ($modal.length) {
          $modal.removeClass('active');
          $modal.attr('hidden', 'hidden');
          $('.sa-hb-btn[data-modal-id="' + modalId + '"]').attr('aria-expanded', 'false');
          $('body').removeClass('sky-offcanvas-open').css('overflow', '');

          // Close all open accordions when closing modal
          $modal.find('.sky-nav-menu-parent.accordion-open').removeClass('accordion-open');
          $modal.find('.sky-nav-menu-dropdown-nav.active').removeClass('active').attr('hidden', 'hidden');
      }
  },

  toggleAccordion: function ($trigger) {
    const $parent = $trigger.closest('.sky-nav-menu-parent');
    const $submenu = $parent.find('> .sky-nav-menu-dropdown-nav');
    const isOpen = $parent.hasClass('accordion-open');

    this.closeSiblings($parent);

    if (isOpen) {
      this.closeAccordion($parent, $submenu);
    } else {
      this.openAccordion($parent, $submenu);
    }
  },

  openAccordion: function ($parent, $submenu) {
    $parent.addClass('accordion-open');
    $submenu.removeAttr('hidden').addClass('active');
  },

  closeAccordion: function ($parent, $submenu) {
    $parent.removeClass('accordion-open');
    $submenu.removeClass('active').attr('hidden', 'hidden');

    // Close nested accordions
    $submenu.find('.sky-nav-menu-parent').removeClass('accordion-open');
    $submenu.find('.sky-nav-menu-dropdown-nav').removeClass('active').attr('hidden', 'hidden');
  },

  closeSiblings: function ($parent) {
    $parent.siblings('.sky-nav-menu-parent').each((index, element) => {
      const $sibling = $(element);
      const $siblingSubmenu = $sibling.find('> .sky-nav-menu-dropdown-nav');

      $sibling.removeClass('accordion-open');
      $siblingSubmenu.removeClass('active').attr('hidden', 'hidden');
    });
  },

  initStates: function () {
    setTimeout(() => {
      this.$menu.find('.sky-nav-menu-parent.accordion-open').each((index, element) => {
        const $parent = $(element);
        const $submenu = $parent.find('> .sky-nav-menu-dropdown-nav');
        $submenu.removeAttr('hidden').addClass('active');
      });
    }, 100);
  }
};

var widgetNavMenu = function ($scope, $) {
  var $navMenu = $scope.find('.sky-nav-menu-wrapper'),
    $settings = $navMenu.data('settings');

  if (!$navMenu.length) {
    return;
  }

  // No `core` flag = rendered by Pro 5.0.2 or older, which still ships this widget. When that
  // Pro's own script is loaded too (editor, merged bundle) it binds the widget — don't bind twice.
  if (!($settings && $settings.core) && $.fn.bdkoderMenu) {
    return;
  }

  $(document).ready(function () {
    $('#' + $settings.id).find(".sky-nav-menu").saNavMenu({
      animationSpeed: $settings.animation_speed ? $settings.animation_speed : 'fast',
    });

  // Move the offcanvas panel to <body> before init. It is positioned against the
  // viewport, but a `transform`, `filter` or `backdrop-filter` on any ancestor makes
  // that ancestor the containing block for fixed descendants — an Elementor container
  // with a glass blur traps the panel inside the header, so `left:-450px` no longer
  // clears the screen and `height:100%` resolves to the header's height. No Elementor
  // style control targets the panel, so the move only has to keep the vendor CSS in
  // scope, which is what the wrapper class is for.
    var $panel  = $scope.find('.sa-offcanvas-wrapper'),
      // The overlay is a sibling of the panel, so it has to travel with it — and stay
      // immediately after it, which is what the `.active + .sky-offcanvas-overlay` rule
      // in nav-menu.less keys off.
      $overlay  = $scope.find('.sky-offcanvas-overlay'),
      portalSel = '.sa-offcanvas-portal[data-owner="' + $settings.id + '"]',
      $host;

    if ($panel.length) {
      $('body').children(portalSel).remove();
      $host = $('<div class="elementor-widget-sky-nav-menu sa-offcanvas-portal"></div>')
        .attr('data-owner', $settings.id)
        .append($panel)
        .append($overlay)
        .appendTo('body');
    } else {
      // Re-init on the same DOM (editor refresh): the panel already lives in its portal.
      $host = $('body').children(portalSel);
    }

    OffcanvasAccordion.init($host.length ? $host : $scope, $settings.id);

  // Custom trigger — any element matching the selector opens the panel
    if ($settings.trigger_selector) {
      $(document)
        .off('click.saNav' + $settings.id)
        .on('click.saNav' + $settings.id, $settings.trigger_selector, function (e) {
          e.preventDefault();
          OffcanvasAccordion.openModal($settings.id + '-offcanvas');
        });
    }
  });
};

    jQuery(window).on('elementor/frontend/init', function () {
        elementorFrontend.hooks.addAction('frontend/element_ready/sky-nav-menu.default', widgetNavMenu);
    });

}(jQuery, window.elementorFrontend));
