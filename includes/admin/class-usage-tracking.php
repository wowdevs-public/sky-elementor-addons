<?php
/**
 * Opt-in usage tracking.
 *
 * Off until an administrator clicks "Yes, share" in the notice or turns the switch on under
 * Sky Addons → Advanced. Nothing is sent before that, and the same switch turns it off again.
 * What is sent: see get_data(). The notice text and readme.txt (External Services) list the
 * same fields. Change all three together.
 *
 * @package Sky_Addons
 */

namespace Sky_Addons\Admin;

defined( 'ABSPATH' ) || exit;

class Usage_Tracking {

	/** 'yes' or 'no'. Missing = not asked yet = off. */
	const OPTION = 'sky_addons_usage_tracking';

	/** Timestamp of the next report. */
	const NEXT_OPTION = 'sky_addons_usage_tracking_next';

	/** Set while the notice is snoozed. */
	const SNOOZE = 'sky_addons_usage_tracking_snooze';

	const ACTION = 'sky_addons_usage_tracking';

	const ENDPOINT = 'https://dashboard.wowdevs.com/wp-json/dci/v1/data-insights';

	/** Public identifier of this product on the endpoint, not a secret. */
	const PUBLIC_KEY = 'pk_KBsDjbVN4rZidFoSQzBFrXIuMmHvOJvm';

	const PRODUCT_ID = 1;

	public static function init() {
		add_action( 'admin_init', [ __CLASS__, 'maybe_send' ] );
		add_action( 'admin_notices', [ __CLASS__, 'notice' ] );
		add_action( 'admin_post_' . self::ACTION, [ __CLASS__, 'handle_choice' ] );
	}

	public static function is_allowed() {
		return 'yes' === get_option( self::OPTION );
	}

	/**
	 * Save the choice of the administrator.
	 *
	 * @param bool $allowed True to share data, false to stop.
	 */
	public static function set_allowed( $allowed ) {
		update_option( self::OPTION, $allowed ? 'yes' : 'no' );
		delete_option( self::NEXT_OPTION );
	}

	/**
	 * Send one report a month, only with consent.
	 */
	public static function maybe_send() {
		if ( ! self::is_allowed() || wp_doing_ajax() || ! current_user_can( 'manage_options' ) ) {
			return;
		}

		if ( time() < (int) get_option( self::NEXT_OPTION, 0 ) ) {
			return;
		}

		update_option( self::NEXT_OPTION, time() + MONTH_IN_SECONDS, false );

		wp_safe_remote_post(
			self::ENDPOINT,
			[
				'timeout'  => 8,
				'blocking' => false,
				'headers'  => [
					'Content-Type' => 'application/json',
					'X-API-KEY'    => self::PUBLIC_KEY,
				],
				'body'     => wp_json_encode( self::get_data() ),
			]
		);
	}

	/**
	 * Everything that is sent.
	 *
	 * @return array
	 */
	private static function get_data() {
		$theme   = wp_get_theme();
		$plugins = self::get_active_plugins();

		return [
			'public_key'   => self::PUBLIC_KEY,
			'product_id'   => self::PRODUCT_ID,
			'email'        => get_option( 'admin_email' ),
			'website_url'  => site_url(),
			'website_data' => [
				'plugin_version'       => SKY_ADDONS_VERSION,
				'wp_version'           => get_bloginfo( 'version' ),
				'php_version'          => PHP_VERSION,
				'locale'               => get_locale(),
				'wp_multisite'         => is_multisite() ? 'Yes' : 'No',
				'theme_name'           => $theme->get( 'Name' ),
				'theme_version'        => $theme->get( 'Version' ),
				'active_plugins'       => $plugins,
				'active_plugins_count' => count( $plugins ),
			],
		];
	}

	/**
	 * File name, name and version of the active plugins.
	 *
	 * @return array Plugin file => { name, version }.
	 */
	private static function get_active_plugins() {
		require_once ABSPATH . 'wp-admin/includes/plugin.php';

		$active = [];

		foreach ( get_plugins() as $file => $plugin ) {
			if ( is_plugin_active( $file ) ) {
				$active[ $file ] = [
					'name'    => wp_strip_all_tags( $plugin['Name'] ),
					'version' => wp_strip_all_tags( $plugin['Version'] ),
				];
			}
		}

		return $active;
	}

	/**
	 * Ask once, on the Sky Addons screen only, three days after the installation.
	 */
	public static function notice() {
		if ( ! self::should_ask() ) {
			return;
		}
		?>
		<div class="notice notice-info">
			<p><strong><?php esc_html_e( 'Help improve Sky Addons?', 'sky-elementor-addons' ); ?></strong></p>
			<p>
				<?php esc_html_e( 'If you agree, this site sends a report to wowDevs once a month: the site admin email address, the site URL, the Sky Addons, WordPress and PHP versions, the site language, whether it is a multisite, the name and version of the active theme, and the name, version and file name of the active plugins. We use it to plan features and may email you about Sky Addons.', 'sky-elementor-addons' ); ?>
			</p>
			<p>
				<?php esc_html_e( 'Nothing is sent unless you agree. You can stop it at any time under Sky Addons → Advanced → Privacy.', 'sky-elementor-addons' ); ?>
				<a href="https://wowdevs.com/privacy-policy/" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Privacy Policy', 'sky-elementor-addons' ); ?></a>
			</p>
			<p>
				<a class="button" href="<?php echo esc_url( self::choice_url( 'yes' ) ); ?>"><?php esc_html_e( 'Yes, share', 'sky-elementor-addons' ); ?></a>
				<a class="button" href="<?php echo esc_url( self::choice_url( 'no' ) ); ?>"><?php esc_html_e( 'No, thanks', 'sky-elementor-addons' ); ?></a>
				<a class="button-link" style="margin-inline-start:8px;line-height:30px" href="<?php echo esc_url( self::choice_url( 'later' ) ); ?>"><?php esc_html_e( 'Ask me later', 'sky-elementor-addons' ); ?></a>
			</p>
		</div>
		<?php
	}

	/**
	 * Whether the question is on the current screen. The review notice waits for it.
	 *
	 * @return bool
	 */
	public static function should_ask() {
		$screen = get_current_screen();

		return $screen
			&& 'toplevel_page_sky-addons' === $screen->id
			&& current_user_can( 'manage_options' )
			&& false === get_option( self::OPTION )
			&& ! get_transient( self::SNOOZE )
			&& ! self::declined_before()
			&& time() - (int) get_option( 'sky_addons_installed', time() ) >= 3 * DAY_IN_SECONDS;
	}

	private static function choice_url( $choice ) {
		return wp_nonce_url( admin_url( 'admin-post.php?action=' . self::ACTION . '&choice=' . $choice ), self::ACTION );
	}

	public static function handle_choice() {
		check_admin_referer( self::ACTION );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You are not allowed to do this.', 'sky-elementor-addons' ), '', [ 'response' => 403 ] );
		}

		$choice = isset( $_GET['choice'] ) ? sanitize_key( wp_unslash( $_GET['choice'] ) ) : '';

		if ( 'yes' === $choice || 'no' === $choice ) {
			self::set_allowed( 'yes' === $choice );
		} elseif ( 'later' === $choice ) {
			set_transient( self::SNOOZE, 1, MONTH_IN_SECONDS );
		}

		wp_safe_redirect( admin_url( 'admin.php?page=sky-addons' ) );
		exit;
	}

	/**
	 * Someone who said no before version 4.4.0 is not asked again. An old "yes" is not carried
	 * over, because the old notice did not list what was sent.
	 */
	private static function declined_before() {
		return 'disallow' === get_option( 'dci_allow_status_dci_sky_addons_for_elementor_' . md5( 'Sky Addons for Elementor' ) );
	}
}
