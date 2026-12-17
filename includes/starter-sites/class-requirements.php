<?php

namespace Sky_Addons\Starter_Sites;

defined( 'ABSPATH' ) || exit;

/**
 * Compares what a kit needs with what the site has, and installs the
 * WordPress.org plugins a kit lists.
 */
class Requirements {

	/**
	 * The theme every ready website is built on.
	 */
	const THEME = 'hello-elementor';

	/**
	 * Every requirement of a kit as a row the wizard can show.
	 *
	 * Row: id, label, status (`ok` | `action` | `blocked`), message, and for an
	 * `action` row the `plugin` slug the install route accepts.
	 *
	 * @param array $kit Normalized kit.
	 *
	 * @return array { rows: array, can_import: bool }
	 */
	public static function check( array $kit ) {
		$rows = [];

		$rows[] = self::version_row( 'elementor', 'Elementor', defined( 'ELEMENTOR_VERSION' ) ? ELEMENTOR_VERSION : '', $kit['requires']['elementor'] );
		$rows[] = self::version_row( 'core', 'Sky Addons', SKY_ADDONS_VERSION, $kit['requires']['core'] );

		if ( $kit['is_pro'] ) {
			$rows[] = self::pro_row( $kit['requires']['pro'] );
		}

		if ( ! Importer::is_supported() ) {
			$rows[] = [
				'id'      => 'engine',
				'label'   => esc_html__( 'Import engine', 'sky-elementor-addons' ),
				'status'  => 'blocked',
				'message' => esc_html__( 'This Elementor version cannot run the import. Please update Elementor.', 'sky-elementor-addons' ),
			];
		}

		foreach ( [ 'ZipArchive', 'DOMDocument' ] as $class ) {
			if ( ! class_exists( $class ) ) {
				$rows[] = [
					'id'      => strtolower( $class ),
					'label'   => $class,
					'status'  => 'blocked',
					/* translators: %s: PHP class name. */
					'message' => sprintf( esc_html__( 'The PHP extension that provides %s is missing. Please ask your host to enable it.', 'sky-elementor-addons' ), $class ),
				];
			}
		}

		$theme  = wp_get_theme();
		$rows[] = [
			'id'     => 'theme',
			'label'  => 'Hello Elementor',
			'status' => 'ok',
			'message' => in_array( self::THEME, [ $theme->get_stylesheet(), $theme->get_template() ], true )
				? esc_html__( 'Active', 'sky-elementor-addons' )
				: esc_html__( 'Will be installed and activated. Your current theme stays installed.', 'sky-elementor-addons' ),
		];

		foreach ( $kit['requires']['plugins'] as $plugin ) {
			$rows[] = self::plugin_row( $plugin );
		}

		$can_import = true;

		foreach ( $rows as $row ) {
			if ( 'ok' !== $row['status'] ) {
				$can_import = false;
			}
		}

		return [
			'rows'       => $rows,
			'can_import' => $can_import,
		];
	}

	/**
	 * Install (when missing) and activate one WordPress.org plugin that the kit lists.
	 *
	 * @param array  $kit  Normalized kit.
	 * @param string $slug Plugin slug. Must be one of the kit's plugins.
	 *
	 * @return true|\WP_Error
	 */
	public static function install_plugin( array $kit, $slug ) {
		$slug = is_scalar( $slug ) ? (string) $slug : '';

		if ( ! in_array( $slug, wp_list_pluck( $kit['requires']['plugins'], 'slug' ), true ) ) {
			return new \WP_Error( 'sky_plugin_not_listed', esc_html__( 'This plugin is not part of the ready website.', 'sky-elementor-addons' ) );
		}

		if ( ! current_user_can( 'install_plugins' ) || ! current_user_can( 'activate_plugins' ) ) {
			return new \WP_Error( 'sky_plugin_cap', esc_html__( 'You are not allowed to install plugins on this site.', 'sky-elementor-addons' ) );
		}

		require_once ABSPATH . 'wp-admin/includes/plugin.php';

		$file = self::plugin_file( $slug );

		if ( ! $file ) {
			require_once ABSPATH . 'wp-admin/includes/file.php';
			require_once ABSPATH . 'wp-admin/includes/plugin-install.php';
			require_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';

			$api = plugins_api(
				'plugin_information',
				[
					'slug'   => $slug,
					'fields' => [ 'sections' => false ],
				]
			);

			if ( is_wp_error( $api ) || empty( $api->download_link ) ) {
				return new \WP_Error( 'sky_plugin_api', esc_html__( 'The plugin was not found on WordPress.org.', 'sky-elementor-addons' ) );
			}

			$skin     = new \WP_Ajax_Upgrader_Skin();
			$upgrader = new \Plugin_Upgrader( $skin );
			$result   = $upgrader->install( $api->download_link );

			if ( is_wp_error( $result ) ) {
				return $result;
			}

			// WordPress reports some failures (for example a PHP version that is too old) only through the skin.
			$messages = $skin->get_upgrade_messages();

			// get_error_codes(), not has_errors(): that one needs WordPress 5.1.
			if ( true !== $result && $skin->get_errors()->get_error_codes() && $messages ) {
				array_pop( $messages ); // "Plugin installation failed."

				return new \WP_Error( 'sky_plugin_install', wp_strip_all_tags( (string) end( $messages ) ) );
			}

			wp_clean_plugins_cache();
			$file = self::plugin_file( $slug );

			if ( ! $file ) {
				return new \WP_Error( 'sky_plugin_install', esc_html__( 'The plugin could not be installed. Please install it from the Plugins screen.', 'sky-elementor-addons' ) );
			}
		}

		if ( ! is_plugin_active( $file ) ) {
			$activated = activate_plugin( $file );

			if ( is_wp_error( $activated ) ) {
				return $activated;
			}
		}

		return true;
	}

	/**
	 * The main file of an installed plugin, by its folder name.
	 *
	 * @param string $slug Plugin folder.
	 *
	 * @return string Empty when the plugin is not installed.
	 */
	private static function plugin_file( $slug ) {
		foreach ( array_keys( get_plugins() ) as $file ) {
			if ( 0 === strpos( $file, $slug . '/' ) ) {
				return $file;
			}
		}

		return '';
	}

	private static function plugin_row( array $plugin ) {
		require_once ABSPATH . 'wp-admin/includes/plugin.php';

		$file = self::plugin_file( $plugin['slug'] );

		// Advanced Custom Fields has the same API as Secure Custom Fields, and the two must not run together.
		$same_api = 'secure-custom-fields' === $plugin['slug'] && function_exists( 'acf_import_internal_post_type' );

		if ( $same_api || ( $file && is_plugin_active( $file ) ) ) {
			return [
				'id'      => 'plugin-' . $plugin['slug'],
				'label'   => $plugin['name'],
				'status'  => 'ok',
				'message' => esc_html__( 'Active', 'sky-elementor-addons' ),
			];
		}

		return [
			'id'      => 'plugin-' . $plugin['slug'],
			'label'   => $plugin['name'],
			'status'  => 'action',
			'plugin'  => $plugin['slug'],
			'message' => $file ? esc_html__( 'Installed, not active', 'sky-elementor-addons' ) : esc_html__( 'Not installed', 'sky-elementor-addons' ),
		];
	}

	private static function version_row( $id, $label, $current, $needed ) {
		$ok = '' === $needed || ( '' !== $current && version_compare( $current, $needed, '>=' ) );

		return [
			'id'     => $id,
			'label'  => $label,
			'status' => $ok ? 'ok' : 'blocked',
			'message' => $ok
				? $current
				/* translators: 1: needed version, 2: installed version. */
				: sprintf( esc_html__( 'Version %1$s or newer is needed. You have %2$s. Please update first.', 'sky-elementor-addons' ), $needed, $current ),
		];
	}

	private static function pro_row( $needed ) {
		$label = 'Sky Addons Pro';

		if ( ! function_exists( 'sky_addons_init_pro' ) || true !== sky_addons_init_pro() ) {
			return [
				'id'      => 'pro',
				'label'   => $label,
				'status'  => 'blocked',
				'message' => esc_html__( 'This ready website needs Sky Addons Pro with an active license.', 'sky-elementor-addons' ),
			];
		}

		return self::version_row( 'pro', $label, defined( 'SKY_ADDONS_PRO_VERSION' ) ? SKY_ADDONS_PRO_VERSION : '', $needed );
	}
}
