<?php
/**
 * Atomic (Elementor V4) styles for templates rendered by Sky Addons.
 *
 * Elementor builds the CSS of atomic elements (local styles, global classes,
 * variables) only for posts announced through `elementor/post/render` before
 * `elementor/frontend/after_enqueue_post_styles` runs in <head>. A template that
 * a Sky widget prints mid-page through get_builder_content() is never announced,
 * so its atomic markup renders unstyled. This class announces those templates.
 *
 * It only fires Elementor's own actions; it never changes saved data, control
 * keys or markup. Every callback is wrapped in try/catch so a change in
 * Elementor internals degrades to the old behaviour (no atomic CSS), never to
 * a broken page.
 *
 * Spec: .ai/features/atomic-support/00-spec.md
 *
 * @package Sky_Addons
 */

namespace Sky_Addons\Includes\Atomic;

defined( 'ABSPATH' ) || exit;

class Atomic_Template_Styles {

	const CACHE_KEY = 'sky-atomic-template-ids';

	/**
	 * Setting keys that hold an Elementor template ID on Sky widgets, at any
	 * depth (top level or repeater rows).
	 */
	const TEMPLATE_KEYS = [ 'template_id', 'posts_template_id', 'menu_template', 'anywhere_id' ];

	/**
	 * Posts already announced in this request (post_id => true).
	 *
	 * @var array
	 */
	private $declared = [];

	private static $instance = null;

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}

	/**
	 * True when this Elementor has the atomic styles pipeline.
	 */
	public static function is_supported() {
		if ( ! class_exists( '\Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager' ) ) {
			return false;
		}

		// The class ships even when the atomic experiment is off; then Elementor
		// never registers the styles manager hooks, so there is nothing to feed.
		$module = '\Elementor\Modules\AtomicWidgets\Module';

		return ! class_exists( $module ) || ! method_exists( $module, 'is_active' ) || $module::is_active();
	}

	private function __construct() {
		add_action( 'elementor/post/render', [ $this, 'on_post_render' ] );
		add_action( 'wp_enqueue_scripts', [ $this, 'declare_theme_builder_templates' ], 19 );
		add_action( 'elementor/frontend/before_get_builder_content', [ $this, 'on_before_get_builder_content' ], 10, 2 );
		add_action( 'elementor/document/after_save', [ $this, 'on_document_saved' ], 20 );
		add_action( 'elementor/core/files/clear_cache', [ $this, 'invalidate_all' ] );
	}

	/**
	 * A post is being rendered: announce the templates its Sky widgets render.
	 * Runs again for each announced template, so nesting resolves recursively.
	 *
	 * @param int $post_id Post ID.
	 */
	public function on_post_render( $post_id ) {
		try {
			$post_id = (int) $post_id;

			if ( $post_id <= 0 || isset( $this->declared[ $post_id ] ) ) {
				return;
			}

			$this->declared[ $post_id ] = true;

			foreach ( $this->scan( $post_id )['ids'] as $template_id ) {
				if ( ! isset( $this->declared[ $template_id ] ) ) {
					do_action( 'elementor/post/render', $template_id );
				}
			}
		} catch ( \Throwable $e ) {
			return;
		}
	}

	/**
	 * Sky Theme Builder templates are printed in the body; announce them before
	 * Elementor enqueues post styles (Frontend::enqueue_styles, priority 20).
	 */
	public function declare_theme_builder_templates() {
		try {
			if ( ! class_exists( '\Sky_Addons\ThemeBuilder\Theme_Builder' ) ) {
				return;
			}

			$ids = array_merge(
				array_values( \Sky_Addons\ThemeBuilder\Theme_Builder::template_ids() ),
				\Sky_Addons\ThemeBuilder\Theme_Builder::custom_hook_ids()
			);

			$ids = array_unique( array_filter( array_map( 'intval', $ids ) ) );

			if ( empty( $ids ) ) {
				return;
			}

			foreach ( $ids as $template_id ) {
				do_action( 'elementor/post/render', $template_id );
			}

			// Includes templates nested inside them (announced recursively).
			$has_atomic = false;

			foreach ( array_keys( $this->declared ) as $declared_id ) {
				if ( $this->scan( $declared_id )['atomic'] ) {
					$has_atomic = true;
					break;
				}
			}

			// On a page not built with Elementor, Elementor never runs its style
			// enqueue, so the announcements above would wait for the footer. Run
			// it now, as Elementor Pro's Theme Builder locations do (it is
			// guarded to run once per request). Only when a template really holds
			// atomic elements, so classic sites keep their exact asset order.
			if ( $has_atomic && class_exists( '\Elementor\Plugin' ) && isset( \Elementor\Plugin::$instance->frontend ) ) {
				\Elementor\Plugin::$instance->frontend->enqueue_styles();
			}
		} catch ( \Throwable $e ) {
			return;
		}
	}

	/**
	 * Late fallback: a template rendered after <head> styles were processed and
	 * that nothing announced (shortcode, dynamic source, editor re-render…).
	 *
	 * @param \Elementor\Core\Base\Document $document   Document being rendered.
	 * @param bool                          $is_excerpt Plain-text/excerpt render (e.g. on save): no styles needed.
	 */
	public function on_before_get_builder_content( $document, $is_excerpt = false ) {
		try {
			if ( $is_excerpt || ! is_object( $document ) || ! method_exists( $document, 'get_main_id' ) ) {
				return;
			}

			$flushed     = (bool) did_action( 'elementor/frontend/after_enqueue_post_styles' );
			$editor_ajax = $this->is_editor_ajax_render();

			// Still before <head> styles: the head-time path handles it.
			if ( ! $flushed && ! $editor_ajax && ! did_action( 'wp_head' ) ) {
				return;
			}

			$post_id = (int) $document->get_main_id();

			// Skip only when it was announced AND Elementor already turned the
			// announcements into stylesheets. Theme Builder templates on a page
			// Elementor never enqueued styles for get flushed here.
			if ( $post_id <= 0 || ( $flushed && isset( $this->declared[ $post_id ] ) ) ) {
				return;
			}

			$queued = wp_styles()->queue;

			do_action( 'elementor/post/render', $post_id );

			// Rendered inside <head> before Elementor's own style pass (e.g. an SEO
			// plugin building a description): announcing is enough, the normal
			// head pass turns it into stylesheets in the right order.
			if ( ! $flushed && doing_action( 'wp_head' ) ) {
				return;
			}

			// Atomic_Styles_Manager only renders when new post IDs arrived, so
			// this is a no-op when everything was announced already. A late
			// wp_enqueue_style() is printed by WordPress in the footer.
			do_action( 'elementor/frontend/after_enqueue_post_styles' );

			if ( $editor_ajax ) {
				$new = array_values( array_diff( wp_styles()->queue, $queued ) );

				if ( $new ) {
					// The editor's widget re-render returns buffered HTML with no
					// footer, so print the new stylesheet links into that buffer.
					wp_styles()->do_items( $new );
				}
			}
		} catch ( \Throwable $e ) {
			return;
		}
	}

	/**
	 * @param \Elementor\Core\Base\Document $document Saved document.
	 */
	public function on_document_saved( $document ) {
		try {
			if ( is_object( $document ) && method_exists( $document, 'get_main_id' ) ) {
				$this->invalidate( [ self::CACHE_KEY, (int) $document->get_main_id() ] );
			}
		} catch ( \Throwable $e ) {
			return;
		}
	}

	public function invalidate_all() {
		try {
			$this->invalidate( [ self::CACHE_KEY ] );
		} catch ( \Throwable $e ) {
			return;
		}
	}

	/**
	 * Scan a post's element tree once (cached per post): the template IDs its
	 * Sky widgets render, and whether it holds atomic elements itself.
	 *
	 * @param int $post_id Post ID.
	 * @return array{ids: int[], atomic: bool}
	 */
	private function scan( $post_id ) {
		static $memo = [];

		if ( isset( $memo[ $post_id ] ) ) {
			return $memo[ $post_id ];
		}

		$cache = $this->get_cache_validity();
		$path  = [ self::CACHE_KEY, $post_id ];

		if ( $cache && $cache->is_valid( $path ) ) {
			$meta = $cache->get_meta( $path );

			if ( is_array( $meta ) && isset( $meta['ids'] ) && is_array( $meta['ids'] ) ) {
				$memo[ $post_id ] = [
					'ids'    => array_map( 'intval', $meta['ids'] ),
					'atomic' => ! empty( $meta['atomic'] ),
				];

				return $memo[ $post_id ];
			}
		}

		$result = [
			'ids'    => [],
			'atomic' => false,
		];
		$data   = get_post_meta( $post_id, '_elementor_data', true );

		if ( is_string( $data ) && '' !== $data ) {
			$data = json_decode( $data, true );
		}

		if ( is_array( $data ) ) {
			$this->collect_from_elements( $data, $result );
		}

		$result['ids'] = array_values( array_unique( $result['ids'] ) );

		// Nothing to remember for posts without Sky templates or atomic elements:
		// keeps the cache option small on large classic sites.
		if ( $cache && ( $result['ids'] || $result['atomic'] ) ) {
			$cache->validate( $path, $result );
		}

		$memo[ $post_id ] = $result;

		return $result;
	}

	/**
	 * @param array $elements Element tree.
	 * @param array $result   Scan result (by reference).
	 */
	private function collect_from_elements( array $elements, array &$result ) {
		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			$widget_type = isset( $element['widgetType'] ) ? (string) $element['widgetType'] : '';
			$el_type     = isset( $element['elType'] ) ? (string) $element['elType'] : '';

			// Atomic element types and widgets are all prefixed `e-` (e-flexbox, e-div-block, e-heading…).
			if ( 0 === strpos( $el_type, 'e-' ) || 0 === strpos( $widget_type, 'e-' ) ) {
				$result['atomic'] = true;
			}

			if ( 0 === strpos( $widget_type, 'sky-' ) && ! empty( $element['settings'] ) && is_array( $element['settings'] ) ) {
				$this->collect_from_settings( $element['settings'], $result['ids'], 0 );
			}

			if ( ! empty( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$this->collect_from_elements( $element['elements'], $result );
			}
		}
	}

	/**
	 * Walk widget settings, including repeater rows (arrays of arrays).
	 *
	 * @param array $settings Settings or a repeater row.
	 * @param int[] $ids      Collected IDs (by reference).
	 * @param int   $depth    Recursion depth guard.
	 */
	private function collect_from_settings( array $settings, array &$ids, $depth ) {
		if ( $depth > 3 ) {
			return;
		}

		foreach ( $settings as $key => $value ) {
			if ( is_array( $value ) ) {
				$this->collect_from_settings( $value, $ids, $depth + 1 );
				continue;
			}

			if ( is_string( $key ) && in_array( $key, self::TEMPLATE_KEYS, true ) && is_numeric( $value ) && (int) $value > 0 ) {
				$ids[] = (int) $value;
			}
		}
	}

	private function is_editor_ajax_render() {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- read-only routing check, Elementor verifies its own nonce.
		if ( ! wp_doing_ajax() || ! isset( $_REQUEST['action'] ) || 'elementor_ajax' !== $_REQUEST['action'] ) {
			return false;
		}

		// Only the editor's widget re-render; never a save or any other batched action.
		$actions = isset( $_REQUEST['actions'] ) && is_string( $_REQUEST['actions'] ) ? wp_unslash( $_REQUEST['actions'] ) : '';
		// phpcs:enable WordPress.Security.NonceVerification.Recommended

		return false !== strpos( $actions, '"render_widget"' );
	}

	/**
	 * @return \Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity|null
	 */
	private function get_cache_validity() {
		$class = '\Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity';

		return class_exists( $class ) ? new $class() : null;
	}

	private function invalidate( array $path ) {
		$cache = $this->get_cache_validity();

		if ( $cache ) {
			$cache->invalidate( $path );
		}
	}
}
