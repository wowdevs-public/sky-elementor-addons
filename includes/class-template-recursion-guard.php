<?php
/**
 * Stops a template from rendering inside itself.
 *
 * Sky widgets render saved templates (Loop Grid item, Tabs, Modal, Mega Menu, Theme Builder…).
 * If template A shows template B and B shows A again, Elementor recurses until PHP runs out
 * of memory and the whole page fatals. Elementor has no guard for this.
 *
 * Every template render goes through Frontend::get_builder_content():
 *   builder_content_data filter → before_get_builder_content action → render → get_builder_content action.
 * We keep a stack of the posts being rendered and hand back empty data for a post that is
 * already on it, so the repeat renders nothing. Normal pages never repeat an ID while it is
 * still rendering, so their output is unchanged.
 *
 * Spec: .ai/features/atomic-support/00-spec.md § Template cycle guard
 *
 * @package Sky_Addons
 */

namespace Sky_Addons\Includes;

defined( 'ABSPATH' ) || exit;

class Template_Recursion_Guard {

	/**
	 * Renders in progress, outermost first: [ post ID, output-buffer level at push ].
	 * get_builder_content() opens its own buffer right after the push, so a render is still
	 * running only while the buffer level is above the one stored.
	 */
	private static $stack = [];

	/**
	 * Post ID that passed the filter and is about to render (the filter is also applied by
	 * template export and components, which never fire the matching actions).
	 */
	private static $pending = null;

	public static function init() {
		add_filter( 'elementor/frontend/builder_content_data', [ __CLASS__, 'filter_data' ], PHP_INT_MAX, 2 );
		add_action( 'elementor/frontend/before_get_builder_content', [ __CLASS__, 'push' ], 0 );
		add_action( 'elementor/frontend/get_builder_content', [ __CLASS__, 'pop' ], 0 );
	}

	public static function filter_data( $data, $post_id = 0 ) {
		$post_id = absint( $post_id );
		$level   = ob_get_level();

		// Drop renders that ended without the closing action (exception, data emptied later).
		while ( self::$stack && end( self::$stack )[1] >= $level ) {
			array_pop( self::$stack );
		}

		if ( $post_id && in_array( $post_id, array_column( self::$stack, 0 ), true ) ) {
			self::$pending = null;
			return []; // Already rendering higher up: render nothing instead of looping.
		}

		self::$pending = ( $post_id && ! empty( $data ) ) ? $post_id : null;

		return $data;
	}

	public static function push() {
		if ( null !== self::$pending ) {
			self::$stack[] = [ self::$pending, ob_get_level() ];
			self::$pending = null;
		}
	}

	public static function pop() {
		// The finished render's entry has the current level; if it was already dropped, the top
		// is its parent (lower level) and must stay.
		if ( self::$stack && end( self::$stack )[1] >= ob_get_level() ) {
			array_pop( self::$stack );
		}
	}
}
