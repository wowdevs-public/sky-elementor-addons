<?php

namespace Sky_Addons\Includes\DynamicTags\Tags\Text;

use Sky_Addons\Includes\Traits\UtilsTrait;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Dynamic_Tag_Archive_Meta extends \Elementor\Core\DynamicTags\Tag {

	use UtilsTrait;

	public function get_name(): string {
		return 'sky-addons-archive-meta';
	}

	public function get_title(): string {
		return esc_html__( 'Archive Meta', 'sky-elementor-addons' );
	}

	public function get_group(): array {
		return [ 'sky-addons-archive' ];
	}

	public function get_categories(): array {
		return [
			\Elementor\Modules\DynamicTags\Module::TEXT_CATEGORY,
		];
	}

	protected function register_controls(): void {
		$this->add_control(
			'sky_archive_meta_key',
			[
				'label'       => esc_html__( 'Meta Key', 'sky-elementor-addons' ),
				'type'        => \Elementor\Controls_Manager::TEXT,
				'description' => esc_html__( 'Enter the meta key to retrieve the value', 'sky-elementor-addons' ),
				'ai' => [
					'active' => false,
				],
			]
		);
	}

	protected function register_advanced_section() {
		$this->advanced_controls();
	}

	public function render(): void {
		$key = $this->get_settings( 'sky_archive_meta_key' );

		if ( empty( $key ) ) {
			return;
		}

		$meta_value = '';

		if ( is_category() || is_tag() || is_tax() ) {
			$term_id    = get_queried_object_id();
			$meta_value = $this->can_read_meta_key( 'term', $key, $term_id ) ? get_term_meta( $term_id, $key, true ) : '';
		} elseif ( is_author() ) {
			$author_id  = get_queried_object_id();
			// Key comes from tag settings: same rule as the User Meta tag.
			$meta_value = $this->can_show_private_user_data( $author_id ) && $this->can_read_meta_key( 'user', $key, $author_id ) ? get_user_meta( $author_id, $key, true ) : '';
		}

		if ( is_array( $meta_value ) ) {
			$meta_value = implode( ', ', $meta_value );
		}

		echo wp_kses_post( $this->apply_word_limit( $meta_value ) );
	}
}
