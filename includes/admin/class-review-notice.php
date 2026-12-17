<?php
/**
 * One dismissible notice on the Sky Addons screen that asks for a WordPress.org review.
 * No request to any server.
 *
 * @package Sky_Addons
 */

namespace Sky_Addons\Admin;

defined( 'ABSPATH' ) || exit;

class Review_Notice {

	/** 'done' (reviewed or hidden for good) or a timestamp until which it stays hidden. */
	const OPTION = 'sky_addons_review_notice';

	const ACTION = 'sky_addons_review_notice';

	const REVIEW_URL = 'https://wordpress.org/support/plugin/sky-elementor-addons/reviews/#new-post';

	public static function init() {
		add_action( 'admin_notices', [ __CLASS__, 'notice' ] );
		add_action( 'admin_post_' . self::ACTION, [ __CLASS__, 'handle_choice' ] );
	}

	public static function notice() {
		$screen = get_current_screen();

		if ( ! $screen || 'toplevel_page_sky-addons' !== $screen->id || ! current_user_can( 'manage_options' ) || Usage_Tracking::should_ask() ) {
			return;
		}

		if ( time() - (int) get_option( 'sky_addons_installed', time() ) < 3 * DAY_IN_SECONDS || self::is_hidden() ) {
			return;
		}
		?>
		<div class="notice notice-info">
			<p><strong><?php esc_html_e( 'Enjoying Sky Addons?', 'sky-elementor-addons' ); ?></strong></p>
			<p><?php esc_html_e( 'A short review on WordPress.org helps other people find the plugin.', 'sky-elementor-addons' ); ?></p>
			<p>
				<a class="button" target="_blank" rel="noopener noreferrer" href="<?php echo esc_url( self::choice_url( 'review' ) ); ?>"><?php esc_html_e( 'Write a review', 'sky-elementor-addons' ); ?></a>
				<a class="button" href="<?php echo esc_url( self::choice_url( 'later' ) ); ?>"><?php esc_html_e( 'Maybe later', 'sky-elementor-addons' ); ?></a>
				<a class="button-link" style="margin-inline-start:8px;line-height:30px" href="<?php echo esc_url( self::choice_url( 'never' ) ); ?>"><?php esc_html_e( 'Do not show again', 'sky-elementor-addons' ); ?></a>
			</p>
		</div>
		<?php
	}

	private static function is_hidden() {
		$state = get_option( self::OPTION );

		if ( false !== $state ) {
			return 'done' === $state || time() < (int) $state;
		}

		// Answers given before version 4.4.0: "yes" and "disallow" both mean do not ask again.
		$old = get_option( 'rc_allow_rc_sky_addons_for_elementor_' . md5( 'Sky Addons for Elementor' ) );

		return in_array( $old, [ 'yes', 'disallow' ], true );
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

		if ( 'later' === $choice ) {
			update_option( self::OPTION, (string) ( time() + MONTH_IN_SECONDS ), false );
		} elseif ( 'review' === $choice || 'never' === $choice ) {
			update_option( self::OPTION, 'done', false );
		}

		if ( 'review' === $choice ) {
			wp_redirect( self::REVIEW_URL ); // phpcs:ignore WordPress.Security.SafeRedirect.wp_redirect_wp_redirect -- Fixed WordPress.org address.
			exit;
		}

		$back = wp_get_referer();
		wp_safe_redirect( $back ? $back : admin_url() );
		exit;
	}
}
