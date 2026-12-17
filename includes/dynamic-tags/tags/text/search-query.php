<?php

namespace Sky_Addons\Includes\DynamicTags\Tags\Text;

use Sky_Addons\Includes\Traits\UtilsTrait;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Dynamic_Tag_Search_Query extends \Elementor\Core\DynamicTags\Tag {
	use UtilsTrait;

	public function get_name(): string {
		return 'sky-addons-search-query';
	}

	public function get_title(): string {
		return esc_html__( 'Search Query', 'sky-elementor-addons' );
	}

	public function get_group(): array {
		return [ 'sky-addons-search' ];
	}

	public function get_categories(): array {
		return [
			\Elementor\Modules\DynamicTags\Module::TEXT_CATEGORY,
		];
	}

	protected function register_advanced_section() {
		$this->advanced_controls();
	}

	public function render(): void {
		// Visitor input: encode [ ] so do_shortcode() on the_content cannot run it.
		echo $this->neutralize_shortcodes( esc_html( $this->apply_word_limit( get_search_query() ) ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped with esc_html() first.
	}
}
