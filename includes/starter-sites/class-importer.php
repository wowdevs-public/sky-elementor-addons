<?php

namespace Sky_Addons\Starter_Sites;

use Elementor\Plugin;

defined( 'ABSPATH' ) || exit;

/**
 * Runs an import and removes it again.
 *
 * This is the only file that calls Elementor's kit import engine, which is not
 * a public API. Every call goes through engine() and is_supported(), so an
 * Elementor change shows up as "not supported" in the wizard, never as a fatal.
 */
class Importer {

	const THEME_BUILDER_POST_TYPE = 'wowdevs-hooks';

	const THEME_BUILDER_META_PREFIX = 'wowdevs_theme_builder';

	/**
	 * Elementor's option that lists its import sessions.
	 */
	const ENGINE_SESSIONS_OPTION = 'elementor_import_sessions';

	/**
	 * The post meta Elementor puts on everything it imports.
	 */
	const ENGINE_SESSION_META = '_elementor_import_session_id';

	/**
	 * A post changed this many seconds after the import counts as edited by the user.
	 */
	const EDIT_GRACE = 120;

	/**
	 * Demo files the link pass may still download in one request (Elementor imports the rest).
	 */
	const MAX_FILE_DOWNLOADS = 20;

	/**
	 * Name of our own last step (after Elementor's runners): links, forms, header and footer.
	 */
	const FINALIZE_STEP = 'finalize';

	/**
	 * Elementor's kit import module, or null.
	 *
	 * @return object|null
	 */
	private static function engine() {
		if ( ! class_exists( '\Elementor\Plugin' ) || empty( Plugin::$instance->app ) ) {
			return null;
		}

		$engine = Plugin::$instance->app->get_component( 'import-export' );

		if ( ! is_object( $engine ) ) {
			return null;
		}

		foreach ( [ 'import_kit', 'import_kit_by_runner', 'revert_last_imported_kit' ] as $method ) {
			if ( ! method_exists( $engine, $method ) ) {
				return null;
			}
		}

		return $engine;
	}

	public static function is_supported() {
		return null !== self::engine();
	}

	/**
	 * Download a kit and prepare the import steps.
	 *
	 * @param array $kit     Normalized kit.
	 * @param array $options settings, theme_parts, keep_theme (all bool).
	 *
	 * @return array|\WP_Error Session summary.
	 */
	public static function start( array $kit, array $options ) {
		$engine = self::engine();

		if ( ! $engine ) {
			return new \WP_Error( 'sky_import_engine', esc_html__( 'This Elementor version cannot run the import. Please update Elementor.', 'sky-elementor-addons' ) );
		}

		if ( ! Session::lock() ) {
			return self::busy();
		}

		if ( Session::get() ) {
			return new \WP_Error( 'sky_import_exists', esc_html__( 'A ready website is already imported. Remove or keep it before importing another one.', 'sky-elementor-addons' ) );
		}

		// Elementor installs and activates Hello Elementor inside the "settings" step only.
		if ( empty( $options['settings'] ) ) {
			$options['keep_theme'] = true;
		}

		self::raise_limits();

		$zip = Kits_Api::download( $kit );

		if ( is_wp_error( $zip ) ) {
			return $zip;
		}

		$extras = Extras::load( $kit );

		if ( is_wp_error( $extras ) ) {
			wp_delete_file( $zip );

			return $extras;
		}

		$session = Session::create( $kit, $options );
		$include = [ 'templates', 'content' ];

		$session['demo_links'] = self::read_demo_links( $zip );

		if ( $options['settings'] ) {
			$include[] = 'settings';
		}

		// Saved before anything is created: if this request dies, "Remove this import" still finds it all.
		Session::save( $session );
		Session::track();

		// Post types, fields and forms first: the content steps run in later requests and need them.
		$session['forms'] = Extras::apply( $extras );
		$session          = Session::collect( $session );
		Session::save( $session );

		try {
			$result = $engine->import_kit(
				$zip,
				[
					'referrer' => 'local',
					'include'  => $include,
					// An empty list: Elementor installs no plugins. Requirements does that, from WordPress.org only.
					'plugins'  => [],
				],
				true
			);
		} catch ( \Throwable $error ) {
			wp_delete_file( $zip );
			self::undo_start( $session );

			return new \WP_Error( 'sky_import_start', $error->getMessage() );
		}

		wp_delete_file( $zip );

		if ( empty( $result['session'] ) || empty( $result['runners'] ) || ! is_array( $result['runners'] ) ) {
			self::undo_start( $session );

			return new \WP_Error( 'sky_import_start', esc_html__( 'The import could not be prepared.', 'sky-elementor-addons' ) );
		}

		$session['engine'] = (string) $result['session'];
		// Our own finalize() runs as the last step, in its own request.
		$session['pending']   = array_values( array_map( 'strval', $result['runners'] ) );
		$session['pending'][] = self::FINALIZE_STEP;

		if ( $options['keep_theme'] ) {
			self::drop_theme_from_engine_session( $session['engine'] );
		}

		Session::save( Session::collect( $session ) );

		return Session::summary();
	}

	/**
	 * The import could not be prepared: delete what `start()` already created (extras).
	 *
	 * @param array $session Session that was not saved yet.
	 */
	private static function undo_start( array $session ) {
		Session::save( Session::collect( $session ) );
		self::remove( true );
	}

	/**
	 * Run the next pending step. Call again until `pending` is 0.
	 *
	 * @return array|\WP_Error Session summary plus the `step` that ran.
	 */
	public static function run_next() {
		$engine  = self::engine();
		$session = Session::get();

		if ( empty( $session['slug'] ) || 'running' !== $session['status'] ) {
			return new \WP_Error( 'sky_import_none', esc_html__( 'There is no import in progress.', 'sky-elementor-addons' ) );
		}

		if ( ! $engine || '' === $session['engine'] ) {
			// start() stopped before Elementor prepared the import.
			return new \WP_Error( 'sky_import_broken', esc_html__( 'This import stopped before it could start. Please remove it and import again.', 'sky-elementor-addons' ) );
		}

		if ( empty( $session['pending'] ) ) {
			return Session::summary();
		}

		if ( ! Session::lock() ) {
			return self::busy();
		}

		self::raise_limits();
		Session::track();

		$step = $session['pending'][0];

		if ( self::FINALIZE_STEP === $step ) {
			$session = self::finalize( $session );
			// Files that finalize() downloaded.
			$session = Session::collect( $session );

			$session['pending']  = [];
			$session['status']   = 'done';
			$session['finished'] = time();

			Session::save( $session );

			return array_merge( Session::summary(), [ 'step' => $step ] );
		}

		// An earlier try of this step died or failed (spec R14): undo it, so running it again makes no duplicates.
		if ( isset( $session['attempt']['step'] ) && $session['attempt']['step'] === $step ) {
			$session = self::undo_attempt( $session );
		}

		// Saved before the runner starts: if this request dies, the next one knows what to undo.
		$session['attempt'] = [
			'step'  => $step,
			'posts' => count( $session['posts'] ),
			'terms' => count( $session['terms'] ),
		];
		Session::save( $session );
		Session::start_attempt_log();

		try {
			$result = $engine->import_kit_by_runner( $session['engine'], $step );
		} catch ( \Throwable $error ) {
			// What this step created before it failed still belongs to the import.
			Session::save( Session::collect( $session ) );

			return new \WP_Error( 'sky_import_step', $error->getMessage(), [ 'step' => $step ] );
		}

		array_shift( $session['pending'] );
		unset( $session['attempt'] );
		Session::clear_attempt_log();
		$session              = Session::collect( $session );
		$session['last_step'] = time();

		// Old id → new id of everything imported so far; finalize() needs it in a later request.
		$session['id_map'] = self::collect_id_map( is_array( $result ) ? $result : [] ) + ( isset( $session['id_map'] ) ? $session['id_map'] : [] );

		Session::save( $session );

		return array_merge( Session::summary(), [ 'step' => $step ] );
	}

	/**
	 * Delete what an unfinished try of the current step created. The lock is held, so that try is over.
	 *
	 * The session lists only grow at the end, so everything after the counts stored in `attempt` came from
	 * that try. A process killed hard never recorded its posts: Elementor's mark on them finds those.
	 *
	 * @param array $session Session with `attempt`.
	 *
	 * @return array Session without that try's posts and terms.
	 */
	private static function undo_attempt( array $session ) {
		global $wpdb;

		$log        = Session::attempt_log();
		$keep_posts = array_slice( $session['posts'], 0, (int) $session['attempt']['posts'] );
		$made_posts = array_merge( array_slice( $session['posts'], (int) $session['attempt']['posts'] ), array_diff( $log['posts'], $keep_posts ) );

		if ( '' !== $session['engine'] ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- one-off read during an import step.
			$marked     = $wpdb->get_col( $wpdb->prepare( "SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = %s AND meta_value = %s", self::ENGINE_SESSION_META, $session['engine'] ) );
			$made_posts = array_merge( $made_posts, array_diff( array_map( 'intval', $marked ), $keep_posts ) );
		}

		foreach ( array_unique( array_map( 'intval', $made_posts ) ) as $post_id ) {
			$post = get_post( $post_id );

			if ( $post ) {
				'attachment' === $post->post_type ? wp_delete_attachment( $post_id, true ) : wp_delete_post( $post_id, true );
			}
		}

		$keep_terms = array_slice( $session['terms'], 0, (int) $session['attempt']['terms'], true );
		$made_terms = array_diff_key( array_slice( $session['terms'], (int) $session['attempt']['terms'], null, true ) + $log['terms'], $keep_terms );

		foreach ( $made_terms as $term_id => $taxonomy ) {
			if ( taxonomy_exists( $taxonomy ) ) {
				wp_delete_term( (int) $term_id, $taxonomy );
			}
		}

		$session['posts'] = $keep_posts;
		$session['terms'] = $keep_terms;
		unset( $session['attempt'] );
		Session::clear_attempt_log();

		return $session;
	}

	private static function busy() {
		return new \WP_Error( 'sky_import_busy', esc_html__( 'Another import request is still running. Please wait a moment and try again.', 'sky-elementor-addons' ), [ 'status' => 409 ] );
	}

	/**
	 * Delete what the import created and restore what it changed.
	 *
	 * @param bool $include_edited Also delete imported posts the user edited afterwards.
	 *
	 * @return array|\WP_Error { removed: int, kept: array of { id, title } }
	 */
	public static function remove( $include_edited = false ) {
		$session = Session::get();

		if ( empty( $session['slug'] ) ) {
			return new \WP_Error( 'sky_import_none', esc_html__( 'There is no imported ready website to remove.', 'sky-elementor-addons' ) );
		}

		if ( ! Session::lock() ) {
			return self::busy();
		}

		self::raise_limits();

		// A step that died: its unrecorded posts are only in the attempt log.
		if ( isset( $session['attempt']['step'] ) ) {
			$session = self::undo_attempt( $session );
		}

		$backup = $session['backup'];
		$engine = self::engine();
		$edited = [];
		// A partial session was restored by the first remove; restoring again would undo the user's changes since.
		$restore = 'partial' !== $session['status'];
		// Posts changed after the import's last step were edited by the user (also when the import never finished).
		$since = $session['finished'] ? $session['finished'] : ( isset( $session['last_step'] ) ? $session['last_step'] : $session['started'] );

		if ( ! $include_edited ) {
			foreach ( $session['posts'] as $post_id ) {
				$post = get_post( $post_id );

				if ( $post && strtotime( $post->post_modified_gmt . ' UTC' ) > $since + self::EDIT_GRACE ) {
					$edited[ $post_id ] = true;
					// Elementor's revert deletes every post that carries this mark.
					delete_post_meta( $post_id, self::ENGINE_SESSION_META );
				}
			}
		}

		// Elementor reverts its own last import only. It restores the kit, theme and experiments.
		if ( $restore && $engine && '' !== $session['engine'] && self::last_engine_session() === $session['engine'] ) {
			try {
				$engine->revert_last_imported_kit();
			} catch ( \Throwable $error ) {
				unset( $error ); // Our own restore below covers the same ground.
			}
		}

		// The site must never be left pointing at a kit that is about to be deleted.
		if ( $restore && $backup['active_kit'] && get_post( $backup['active_kit'] ) ) {
			update_option( 'elementor_active_kit', $backup['active_kit'] );
		}

		if ( $restore && current_user_can( 'switch_themes' ) && get_stylesheet() !== $backup['theme'] && wp_get_theme( $backup['theme'] )->exists() ) {
			switch_theme( $backup['theme'] );
		}

		$active_kit = (int) get_option( 'elementor_active_kit' );
		$removed    = 0;
		$kept       = [];
		$kept_ids   = [];

		foreach ( $session['posts'] as $post_id ) {
			$post = get_post( $post_id );

			if ( ! $post || $post_id === $active_kit ) {
				continue;
			}

			if ( isset( $edited[ $post_id ] ) ) {
				$kept[]     = [
					'id'    => $post_id,
					'title' => get_the_title( $post ),
				];
				$kept_ids[] = $post_id;
				continue;
			}

			if ( Extras::delete_definition( $post ) ) {
				++$removed;
				continue;
			}

			$deleted = 'attachment' === $post->post_type ? wp_delete_attachment( $post_id, true ) : wp_delete_post( $post_id, true );

			if ( $deleted ) {
				++$removed;
			}
		}

		foreach ( $session['terms'] as $term_id => $taxonomy ) {
			if ( taxonomy_exists( $taxonomy ) ) {
				wp_delete_term( (int) $term_id, $taxonomy );
			}
		}

		foreach ( $backup['disabled_templates'] as $template_id ) {
			if ( get_post( $template_id ) ) {
				update_post_meta( $template_id, self::THEME_BUILDER_META_PREFIX . '_status', 'enabled' );
			}
		}

		if ( $restore ) {
			update_option( 'show_on_front', $backup['show_on_front'] );
			update_option( 'page_on_front', $backup['page_on_front'] );
			update_option( 'page_for_posts', $backup['page_for_posts'] );
			set_theme_mod( 'nav_menu_locations', is_array( $backup['menu_locations'] ) ? $backup['menu_locations'] : [] );
		}

		self::refresh_site();

		if ( $kept_ids ) {
			// Keep tracking the edited posts, so a second "remove" with the box ticked can delete them.
			$session['posts']  = $kept_ids;
			$session['terms']  = [];
			$session['status'] = 'partial';

			$session['backup']['disabled_templates'] = [];
			Session::save( $session );
		} else {
			Session::delete();
		}

		return [
			'removed' => $removed,
			'kept'    => $kept,
		];
	}

	/**
	 * Stop tracking the import. Everything it created stays on the site for good.
	 */
	public static function keep() {
		Session::delete();
	}

	/**
	 * Work that Elementor's import does not do for Sky Addons data.
	 *
	 * Safe to run again when a previous run died part way.
	 *
	 * @param array $session Session, with `id_map` (old id → new id) collected by the steps.
	 *
	 * @return array Session.
	 */
	private static function finalize( array $session ) {
		$id_map    = isset( $session['id_map'] ) && is_array( $session['id_map'] ) ? $session['id_map'] : [];
		$templates = [];

		foreach ( $session['posts'] as $post_id ) {
			if ( self::THEME_BUILDER_POST_TYPE === get_post_type( $post_id ) ) {
				$templates[] = $post_id;
			}
		}

		// First, and saved at once: the site's own headers this switches off must always be switched back on
		// by remove(). Merged, because a second run finds them already off and returns none.
		$session['backup']['disabled_templates'] = array_values(
			array_unique(
				array_merge(
					$session['backup']['disabled_templates'],
					self::resolve_template_conflicts( $templates, ! empty( $session['options']['theme_parts'] ) )
				)
			)
		);
		Session::save( $session );

		foreach ( $templates as $template_id ) {
			self::repair_template_meta( $template_id, $id_map );
		}

		Extras::remap_forms( $session['posts'], isset( $session['forms'] ) && is_array( $session['forms'] ) ? $session['forms'] : [] );
		Extras::open_forms( $session['posts'] );

		$links = [];

		// Old demo id → demo URL, and old id → new id: the exact address of each imported page.
		foreach ( isset( $session['demo_links'] ) && is_array( $session['demo_links'] ) ? $session['demo_links'] : [] as $old_id => $url ) {
			if ( isset( $id_map[ (int) $old_id ] ) ) {
				$links[ $url ] = $id_map[ (int) $old_id ];
			}
		}

		self::replace_demo_urls( $session['posts'], isset( $session['demo_url'] ) ? $session['demo_url'] : '', $links );

		self::refresh_site();

		return $session;
	}

	/**
	 * Point links at this site instead of the demo.
	 *
	 * Elementor's import keeps every URL as it was on the demo. A link to a demo
	 * page gets this site's address. A demo file URL (`wp-content/`) gets the
	 * imported copy with the same file name, and stays as it is when there is none.
	 *
	 * @param int[]  $post_ids Imported posts.
	 * @param string $demo_url Demo home, for example https://starter.skyaddons.com/law-harlow/.
	 * @param array  $links    Demo URL → new post id, from the kit's manifest.
	 */
	private static function replace_demo_urls( array $post_ids, $demo_url, array $links ) {
		// Kits_Api::normalize_kit() already accepts only an https URL here.
		if ( '' === $demo_url ) {
			return;
		}

		global $wpdb;

		$demo  = trailingslashit( $demo_url );
		$home  = trailingslashit( home_url() );
		$files = [];
		$paths = self::demo_paths( $post_ids, $home );

		// The manifest is exact; it wins over the slug guess in demo_paths().
		foreach ( $links as $url => $new_id ) {
			// Templates have "?wowdevs-hooks=…" URLs: nothing links to them, and their path would be the home's.
			$permalink = 0 === strpos( $url, $demo ) && false === strpos( $url, '?' ) ? get_permalink( $new_id ) : false;

			if ( $permalink ) {
				$paths[ trim( (string) wp_parse_url( substr( $url, strlen( $demo ) ), PHP_URL_PATH ), '/' ) ] = $permalink;
			}
		}

		// File name → imported attachment id.
		foreach ( $post_ids as $post_id ) {
			if ( 'attachment' === get_post_type( $post_id ) ) {
				$file_url = wp_get_attachment_url( $post_id );

				if ( $file_url ) {
					$files[ wp_basename( $file_url ) ] = (int) $post_id;
				}
			}
		}

		$downloads = 0;

		$replace = static function ( $text ) use ( $demo, $home, &$files, $paths ) {
			if ( untrailingslashit( $demo ) === $text ) {
				return $home;
			}

			if ( 0 !== strpos( $text, $demo ) ) {
				return $text;
			}

			if ( 0 === strpos( $text, $demo . 'wp-content/' ) ) {
				$name = wp_basename( $text );

				return ! empty( $files[ $name ] ) ? wp_get_attachment_url( $files[ $name ] ) : $text;
			}

			// "about/#team" → path "about", rest "#team".
			preg_match( '/^([^?#]*)(.*)$/s', substr( $text, strlen( $demo ) ), $parts );
			$path = trim( $parts[1], '/' );

			if ( isset( $paths[ $path ] ) ) {
				return $paths[ $path ] . $parts[2];
			}

			return $home . substr( $text, strlen( $demo ) );
		};

		// Any text: a bare URL, or HTML with links (matched up to the closing quote).
		$replace_text = static function ( $text ) use ( $demo, $replace ) {
			if ( false === strpos( $text, $demo ) ) {
				return $replace( $text );
			}

			return preg_replace_callback(
				'#' . preg_quote( $demo, '#' ) . '[^"\'\s<>()]*#',
				static function ( $found ) use ( $replace ) {
					return $replace( $found[0] );
				},
				$text
			);
		};

		foreach ( $post_ids as $post_id ) {
			$data = get_post_meta( $post_id, '_elementor_data', true );

			if ( is_string( $data ) && false !== strpos( $data, wp_parse_url( $demo, PHP_URL_HOST ) ) ) {
				$elements = json_decode( $data, true );

				if ( is_array( $elements ) ) {
					$walk = static function ( array $values ) use ( &$walk, &$files, &$downloads, $replace_text, $demo ) {
						// An image setting Elementor did not import still holds the demo's { id, url }.
						// That id can be an unrelated image on this site: use an imported copy, or no id.
						if ( isset( $values['url'], $values['id'] ) && is_string( $values['url'] ) && 0 === strpos( $values['url'], $demo . 'wp-content/' ) ) {
							$name = wp_basename( $values['url'] );

							if ( ! isset( $files[ $name ] ) && $downloads < self::MAX_FILE_DOWNLOADS ) {
								++$downloads;
								$files[ $name ] = self::import_file( $values['url'] );
							}

							$values['id'] = ! empty( $files[ $name ] ) ? $files[ $name ] : '';
						}

						foreach ( $values as $key => $value ) {
							if ( is_array( $value ) ) {
								$values[ $key ] = $walk( $value );
							} elseif ( is_string( $value ) ) {
								$values[ $key ] = $replace_text( $value );
							}
						}

						return $values;
					};

					$elements = $walk( $elements );

					// Elementor stores this meta slashed; wp_slash() keeps the JSON intact through update_post_meta().
					update_post_meta( $post_id, '_elementor_data', wp_slash( wp_json_encode( $elements ) ) );
					delete_post_meta( $post_id, '_elementor_element_cache' );
				}
			}

			$menu_url = get_post_meta( $post_id, '_menu_item_url', true );

			if ( is_string( $menu_url ) && '' !== $menu_url && $replace( $menu_url ) !== $menu_url ) {
				update_post_meta( $post_id, '_menu_item_url', $replace( $menu_url ) );
			}

			$content = (string) get_post_field( 'post_content', $post_id, 'raw' );

			if ( false !== strpos( $content, $demo ) ) {
				// A direct update: wp_update_post() would add a revision and run content filters.
				$wpdb->update( $wpdb->posts, [ 'post_content' => $replace_text( $content ) ], [ 'ID' => $post_id ] ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
				clean_post_cache( $post_id );
			}
		}
	}

	/**
	 * Download one demo file into the media library with Elementor's image importer.
	 *
	 * Elementor applies its own rules (an SVG only when unfiltered uploads are on).
	 * The new attachment is recorded by Session::track(), so remove() deletes it.
	 *
	 * @param string $url Demo file URL.
	 *
	 * @return int Attachment id, 0 when the file could not be imported.
	 */
	private static function import_file( $url ) {
		if ( ! class_exists( '\Elementor\Plugin' ) || empty( Plugin::$instance->templates_manager ) ) {
			return 0;
		}

		// Elementor's downloader follows redirects; ours never do (a redirect could leave skyaddons.com).
		$no_redirects = static function ( $args ) {
			$args['redirection'] = 0;

			return $args;
		};

		add_filter( 'http_request_args', $no_redirects );

		$file = Plugin::$instance->templates_manager->get_import_images_instance()->import(
			[
				'id'  => 0,
				'url' => $url,
			]
		);

		remove_filter( 'http_request_args', $no_redirects );

		return is_array( $file ) && ! empty( $file['id'] ) ? (int) $file['id'] : 0;
	}

	/**
	 * Old post id → demo URL, from the kit's `manifest.json`.
	 *
	 * Elementor lists the URL of every page and template it exported. Posts that
	 * travel as WordPress content have no URL there; demo_paths() covers them.
	 *
	 * @param string $zip Kit zip.
	 *
	 * @return array
	 */
	private static function read_demo_links( $zip ) {
		$archive = new \ZipArchive();

		if ( true !== $archive->open( $zip ) ) {
			return [];
		}

		$manifest = json_decode( (string) $archive->getFromName( 'manifest.json' ), true );
		$archive->close();

		$links = [];

		if ( empty( $manifest['content'] ) || ! is_array( $manifest['content'] ) ) {
			return $links;
		}

		foreach ( $manifest['content'] as $items ) {
			foreach ( is_array( $items ) ? $items : [] as $old_id => $item ) {
				if ( is_numeric( $old_id ) && ! empty( $item['url'] ) && is_string( $item['url'] ) ) {
					$links[ (int) $old_id ] = esc_url_raw( $item['url'] );
				}
			}
		}

		return $links;
	}

	/**
	 * Demo path → URL of the imported post on this site.
	 *
	 * When the site already has a page "about", WordPress gives the imported one
	 * the slug "about-2". The demo links to "about/", which on this site is the
	 * site's own page. The demo slug is the imported slug without "-N" when
	 * another post of the same type already owns that slug.
	 *
	 * @param int[]  $post_ids Imported posts.
	 * @param string $home     This site's home URL with a trailing slash.
	 *
	 * @return array Demo path without slashes ("" for home, "about", "services/surgery") → URL.
	 */
	private static function demo_paths( array $post_ids, $home ) {
		global $wpdb;

		$slugs = [];
		$posts = [];

		foreach ( $post_ids as $post_id ) {
			$post = get_post( $post_id );

			if ( ! $post || 'publish' !== $post->post_status || ! is_post_type_viewable( $post->post_type ) || 'attachment' === $post->post_type ) {
				continue;
			}

			$posts[] = $post;

			if ( preg_match( '/^(.+)-\d+$/', $post->post_name, $found ) ) {
				$owner = (int) $wpdb->get_var( // phpcs:ignore WordPress.DB.DirectDatabaseQuery
					$wpdb->prepare( "SELECT ID FROM {$wpdb->posts} WHERE post_name = %s AND post_type = %s AND ID <> %d LIMIT 1", $found[1], $post->post_type, $post->ID )
				);

				if ( $owner && ! in_array( $owner, $post_ids, true ) ) {
					$slugs[ $post->post_name ] = $found[1];
				}
			}
		}

		$paths = [];

		foreach ( $posts as $post ) {
			$url = get_permalink( $post );

			if ( ! $url || ( 0 !== strpos( $url, $home ) && untrailingslashit( $home ) !== $url ) ) {
				continue;
			}

			$segments = array_filter( explode( '/', trim( substr( $url, strlen( $home ) ), '/' ) ), 'strlen' );

			foreach ( $segments as $index => $segment ) {
				if ( isset( $slugs[ $segment ] ) ) {
					$segments[ $index ] = $slugs[ $segment ];
				}
			}

			$paths[ implode( '/', $segments ) ] = $url;
		}

		return $paths;
	}

	/**
	 * Elementor writes exported meta back as a string, so an array arrives
	 * serialized twice. Turn it back into an array and point page ids at the new pages.
	 */
	private static function repair_template_meta( $template_id, array $id_map ) {
		foreach ( get_post_meta( $template_id ) as $key => $values ) {
			if ( 0 !== strpos( $key, self::THEME_BUILDER_META_PREFIX ) ) {
				continue;
			}

			$value = get_post_meta( $template_id, $key, true );

			if ( is_string( $value ) && is_serialized( $value ) ) {
				// Only arrays and scalars are accepted; an object in the kit is dropped.
				$value = @unserialize( $value, [ 'allowed_classes' => false ] ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.PHP.DiscouragedPHPFunctions.serialize_unserialize

				if ( ! is_array( $value ) ) {
					$value = [];
				}
			}

			if ( is_array( $value ) && false !== strpos( $key, '_custom_pages' ) ) {
				foreach ( $value as $index => $item ) {
					if ( isset( $item['value'] ) && is_scalar( $item['value'] ) && isset( $id_map[ (int) $item['value'] ] ) ) {
						$value[ $index ]['value'] = (string) $id_map[ (int) $item['value'] ];
					}
				}
			}

			update_post_meta( $template_id, $key, $value );
		}
	}

	/**
	 * One header and one footer at a time.
	 *
	 * With theme parts on, a header or footer the site already shows is switched
	 * off while the imported one is active (and switched back on by remove()).
	 * With theme parts off, the imported templates are all switched off instead.
	 *
	 * @return int[] Ids of the site's own templates that were switched off.
	 */
	private static function resolve_template_conflicts( array $imported, $activate ) {
		$status_key = self::THEME_BUILDER_META_PREFIX . '_status';
		$type_key   = self::THEME_BUILDER_META_PREFIX . '_type';
		$types      = [];

		foreach ( $imported as $template_id ) {
			if ( ! $activate ) {
				update_post_meta( $template_id, $status_key, 'disabled' );
				continue;
			}

			$type = get_post_meta( $template_id, $type_key, true );

			if ( 'enabled' === get_post_meta( $template_id, $status_key, true ) && in_array( $type, [ 'header', 'footer' ], true ) ) {
				$types[ $type ] = true;
			}
		}

		if ( ! $types ) {
			return [];
		}

		$existing = get_posts(
			[
				'post_type'      => self::THEME_BUILDER_POST_TYPE,
				'post_status'    => 'publish',
				'posts_per_page' => 100,
				'fields'         => 'ids',
				'post__not_in'   => $imported, // phpcs:ignore WordPressVIPMinimum.Performance.WPQueryParams.PostNotIn_post__not_in
				'meta_key'       => $status_key, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
				'meta_value'     => 'enabled', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
			]
		);

		$disabled = [];

		foreach ( $existing as $template_id ) {
			if ( isset( $types[ get_post_meta( $template_id, $type_key, true ) ] ) ) {
				update_post_meta( $template_id, $status_key, 'disabled' );
				$disabled[] = (int) $template_id;
			}
		}

		return $disabled;
	}

	/**
	 * Every "old id => new id" pair in Elementor's imported data.
	 *
	 * The data is nested by runner and post type; the pairs sit under `succeed`.
	 */
	private static function collect_id_map( array $data ) {
		$map = [];

		foreach ( $data as $key => $value ) {
			if ( ! is_array( $value ) ) {
				continue;
			}

			if ( 'succeed' === $key ) {
				foreach ( $value as $old => $new ) {
					if ( is_numeric( $old ) && is_numeric( $new ) ) {
						$map[ (int) $old ] = (int) $new;
					}
				}
				continue;
			}

			$map += self::collect_id_map( $value );
		}

		return $map;
	}

	/**
	 * Take the theme out of a prepared import, so Elementor leaves the active theme alone.
	 */
	private static function drop_theme_from_engine_session( $engine_session ) {
		$sessions = get_option( self::ENGINE_SESSIONS_OPTION, [] );

		if ( isset( $sessions[ $engine_session ]['instance_data']['site_settings']['theme'] ) ) {
			unset( $sessions[ $engine_session ]['instance_data']['site_settings']['theme'] );
			update_option( self::ENGINE_SESSIONS_OPTION, $sessions, false );
		}
	}

	private static function last_engine_session() {
		$sessions = get_option( self::ENGINE_SESSIONS_OPTION, [] );

		if ( ! is_array( $sessions ) || ! $sessions ) {
			return '';
		}

		$last = end( $sessions );

		return isset( $last['session_id'] ) ? (string) $last['session_id'] : '';
	}

	private static function refresh_site() {
		flush_rewrite_rules( false );

		if ( class_exists( '\Elementor\Plugin' ) && ! empty( Plugin::$instance->files_manager ) ) {
			Plugin::$instance->files_manager->clear_cache();
		}
	}

	private static function raise_limits() {
		wp_raise_memory_limit( 'admin' );

		if ( function_exists( 'set_time_limit' ) ) {
			@set_time_limit( 300 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		}

		// Elementor installs the theme and unzips media with admin-only functions that a REST request does not load.
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/theme.php';
		require_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';
	}
}
