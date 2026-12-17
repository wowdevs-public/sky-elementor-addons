<?php

namespace Sky_Addons\Includes\DynamicTags\Tags\Text;

use Sky_Addons\Includes\Traits\UtilsTrait;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Dynamic_Tag_User_Meta extends \Elementor\Core\DynamicTags\Tag {
	use UtilsTrait;

	public function get_name(): string {
		return 'sky-addons-user-meta';
	}

	public function get_title(): string {
		return esc_html__( 'User Meta', 'sky-elementor-addons' );
	}

	public function get_group(): array {
		return [ 'sky-addons-user' ];
	}

	public function get_categories(): array {
		return [
			\Elementor\Modules\DynamicTags\Module::TEXT_CATEGORY,
		];
	}

	public function is_settings_required() {
		return true;
	}

	protected function register_controls(): void {
		$this->common_user_controls();

		$this->add_control(
			'sky_user_meta_key',
			[
				'label' => esc_html__( 'Meta Key', 'sky-elementor-addons' ),
				'type'  => \Elementor\Controls_Manager::TEXT,
			]
		);
	}

	protected function register_advanced_section() {
		$this->advanced_controls();
	}

	public function render(): void {
		$user_id = $this->get_user_id();
		if ( empty( $user_id ) ) {
			return;
		}

		$user = get_user_by( 'id', $user_id );
		if ( empty( $user ) ) {
			return;
		}

		$user_meta_key = $this->get_settings_for_display( 'sky_user_meta_key' );
		if ( empty( $user_meta_key ) ) {
			return;
		}

		// Private data: never protected keys or login sessions, and only for an allowed user.
		if ( is_protected_meta( $user_meta_key, 'user' ) || 'session_tokens' === $user_meta_key || ! $this->can_show_private_user_data( $user_id ) ) {
			return;
		}

		// The user writes this value: encode [ ] so do_shortcode() cannot run it.
		echo $this->neutralize_shortcodes( wp_kses_post( get_user_meta( $user_id, $user_meta_key, true ) ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped, then brackets encoded.
	}
}
