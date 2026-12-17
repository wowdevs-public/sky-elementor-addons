<?php

namespace Sky_Addons\Starter_Sites;

defined( 'ABSPATH' ) || exit;

/**
 * The record of one import: what it created and what it changed.
 *
 * "Remove this import" deletes exactly the ids recorded here and restores the
 * values saved in `backup`. Only one import is tracked at a time.
 */
class Session {

	const OPTION = 'sky_addons_starter_sites_session';

	/**
	 * Only one import request runs at a time (two tabs, two admins).
	 */
	const LOCK = 'sky_addons_starter_sites_lock';

	/**
	 * A lock older than this belongs to a request that died; it is taken over.
	 */
	const LOCK_TTL = 600;

	private static $locked = false;

	/**
	 * Ids created while tracking is on, not yet written to the option.
	 *
	 * @var array
	 */
	private static $posts = [];

	private static $terms = [];

	private static $tracking = false;

	/**
	 * Ids made by the step that is running, written the moment they exist (spec R14). A process killed
	 * hard runs no shutdown function; this list still tells the next request what to undo.
	 */
	const ATTEMPT_LOG = 'sky_addons_starter_sites_attempt_log';

	private static $logging = false;

	public static function start_attempt_log() {
		delete_option( self::ATTEMPT_LOG );
		self::$logging = true;
	}

	public static function clear_attempt_log() {
		self::$logging = false;
		delete_option( self::ATTEMPT_LOG );
	}

	/**
	 * @return array { posts: int[], terms: array term id => taxonomy }
	 */
	public static function attempt_log() {
		$log = get_option( self::ATTEMPT_LOG, [] );

		return [
			'posts' => isset( $log['posts'] ) && is_array( $log['posts'] ) ? array_map( 'intval', array_keys( $log['posts'] ) ) : [],
			'terms' => isset( $log['terms'] ) && is_array( $log['terms'] ) ? $log['terms'] : [],
		];
	}

	private static function log( $kind, $id, $value ) {
		if ( ! self::$logging ) {
			return;
		}

		$log = get_option( self::ATTEMPT_LOG, [] );
		$log = is_array( $log ) ? $log : [];

		$log[ $kind ][ (int) $id ] = $value;
		update_option( self::ATTEMPT_LOG, $log, false );
	}

	/**
	 * The stored session, or an empty array.
	 *
	 * @return array
	 */
	public static function get() {
		$session = get_option( self::OPTION, [] );

		return is_array( $session ) ? $session : [];
	}

	public static function save( array $session ) {
		update_option( self::OPTION, $session, false );
	}

	public static function delete() {
		delete_option( self::OPTION );
	}

	/**
	 * Take the import lock for this request. Released at the end of the request.
	 *
	 * @return bool False while another request holds it.
	 */
	public static function lock() {
		if ( self::$locked ) {
			return true;
		}

		if ( ! add_option( self::LOCK, time(), '', 'no' ) ) {
			$since = (int) get_option( self::LOCK );

			if ( $since && time() - $since < self::LOCK_TTL ) {
				return false;
			}

			update_option( self::LOCK, time(), false );
		}

		self::$locked = true;
		// Runs after a timeout or fatal too.
		register_shutdown_function( [ __CLASS__, 'unlock' ] );

		return true;
	}

	public static function unlock() {
		if ( self::$locked ) {
			self::$locked = false;
			delete_option( self::LOCK );
		}
	}

	/**
	 * A new session with the current values of everything an import may change.
	 *
	 * @param array $kit     Normalized kit.
	 * @param array $options Import options chosen in the wizard.
	 *
	 * @return array
	 */
	public static function create( array $kit, array $options ) {
		return [
			'slug'      => $kit['slug'],
			'title'     => $kit['title'],
			'demo_url'  => isset( $kit['demo_url'] ) ? (string) $kit['demo_url'] : '',
			'options'   => $options,
			'status'    => 'running',
			'started'   => time(),
			// Time of the last step that ran: posts changed later than this were edited by the user.
			'last_step' => time(),
			'finished'  => 0,
			'engine'    => '',
			'pending'   => [],
			'posts'     => [],
			'terms'     => [],
			'forms'     => [],
			'backup' => [
				'show_on_front'      => get_option( 'show_on_front' ),
				'page_on_front'      => (int) get_option( 'page_on_front' ),
				'page_for_posts'     => (int) get_option( 'page_for_posts' ),
				'active_kit'         => (int) get_option( 'elementor_active_kit' ),
				'theme'              => get_stylesheet(),
				'menu_locations'     => get_theme_mod( 'nav_menu_locations', [] ),
				'disabled_templates' => [],
			],
		];
	}

	/**
	 * Start recording every post and term that gets created in this request.
	 */
	public static function track() {
		if ( self::$tracking ) {
			return;
		}

		self::$tracking = true;

		add_action( 'wp_insert_post', [ __CLASS__, 'on_insert_post' ], 10, 3 );
		// WordPress does not fire `wp_insert_post` for attachments.
		add_action( 'add_attachment', [ __CLASS__, 'on_add_attachment' ] );
		add_action( 'created_term', [ __CLASS__, 'on_created_term' ], 10, 3 );

		// A step that dies (timeout, memory) never reaches save(): keep what it created anyway.
		register_shutdown_function( [ __CLASS__, 'save_on_shutdown' ] );
	}

	/**
	 * Add ids that were recorded but not saved to the stored session.
	 */
	public static function save_on_shutdown() {
		$session = self::get();

		if ( empty( $session['slug'] ) || ( ! self::$posts && ! self::$terms ) ) {
			return;
		}

		self::save( self::collect( $session ) );
	}

	public static function on_add_attachment( $post_id ) {
		self::$posts[ (int) $post_id ] = true;
		self::log( 'posts', $post_id, true );
	}

	public static function on_insert_post( $post_id, $post, $update ) {
		if ( $update || 'revision' === $post->post_type ) {
			return;
		}

		self::$posts[ (int) $post_id ] = true;
		self::log( 'posts', $post_id, true );
	}

	public static function on_created_term( $term_id, $tt_id, $taxonomy ) {
		self::$terms[ (int) $term_id ] = (string) $taxonomy;
		self::log( 'terms', $term_id, (string) $taxonomy );
	}

	/**
	 * Add the ids recorded in this request to a session.
	 *
	 * @param array $session Session.
	 *
	 * @return array
	 */
	public static function collect( array $session ) {
		$session['posts'] = array_values( array_unique( array_merge( $session['posts'], array_keys( self::$posts ) ) ) );

		foreach ( self::$terms as $term_id => $taxonomy ) {
			$session['terms'][ $term_id ] = $taxonomy;
		}

		self::$posts = [];
		self::$terms = [];

		return $session;
	}

	/**
	 * What the dashboard needs to know about the session.
	 *
	 * @return array|null
	 */
	public static function summary() {
		$session = self::get();

		if ( empty( $session['slug'] ) ) {
			return null;
		}

		return [
			'slug'     => $session['slug'],
			'title'    => $session['title'],
			'status'   => $session['status'],
			'pending'  => count( $session['pending'] ),
			'finished' => $session['finished'],
			'home_url' => home_url( '/' ),
		];
	}
}
