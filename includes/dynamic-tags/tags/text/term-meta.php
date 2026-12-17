<?php

namespace Sky_Addons\Includes\DynamicTags\Tags\Text;

use Sky_Addons\Includes\Traits\UtilsTrait;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Dynamic_Tag_Term_Meta extends \Elementor\Core\DynamicTags\Tag {
	use UtilsTrait;

	public function get_name(): string {
		return 'sky-addons-term-meta';
	}

	public function get_title(): string {
		return esc_html__( 'Term Meta', 'sky-elementor-addons' );
	}

	public function get_group(): array {
		return [ 'sky-addons-term' ];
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
		$this->common_term_controls();
		$this->add_control('sky_term_meta_key', [
			'label'       => esc_html__( 'Meta Key', 'sky-elementor-addons' ),
			'type'        => \Elementor\Controls_Manager::TEXT,
			'label_block' => true,
			'condition' => [
				'sky_selected_term_id!' => '',
			],
			'ai' => [
				'active' => false,
			],
		]);
	}

	protected function register_advanced_section() {
		$this->advanced_controls();
	}

	public function render(): void {
		$term_id = $this->get_term_id();
		if ( empty( $term_id ) ) {
			return;
		}

		$term_meta_key = $this->get_settings( 'sky_term_meta_key' );
		if ( empty( $term_meta_key ) ) {
			return;
		}

		// Free-text key from tag settings: protected keys only for someone who may edit the term.
		$term_meta = $this->can_read_meta_key( 'term', $term_meta_key, $term_id ) ? get_term_meta( $term_id, $term_meta_key, true ) : '';
		if ( empty( $term_meta ) ) {
			return;
		}

		echo esc_html( $this->apply_word_limit( $term_meta ) );
	}
}
