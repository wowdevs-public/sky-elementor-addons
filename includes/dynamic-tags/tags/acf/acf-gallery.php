<?php

namespace Sky_Addons\Includes\DynamicTags\Tags\Acf;

use Elementor\Controls_Manager;
use Sky_Addons\Includes\Traits\UtilsTrait;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Dynamic_Tag_ACF_Gallery extends \Elementor\Core\DynamicTags\Data_Tag {


	use UtilsTrait;

	private static $dynamic_value_provider;

	public function get_name(): string {
		return 'sky-addons-acf-gallery';
	}

	public function get_title(): string {
		return esc_html__( 'Gallery', 'sky-elementor-addons' );
	}

	public function get_group(): array {
		return [ 'sky-addons-acf' ];
	}

	public function is_settings_required() {
		return true;
	}

	public function get_categories(): array {
		return [ \Elementor\Modules\DynamicTags\Module::GALLERY_CATEGORY ];
	}

	public function get_supported_fields() {
		return [
			'gallery',
		];
	}

	protected function register_controls(): void {

		$this->add_control(
			'sky_acf_field_source',
			[
				'label'   => esc_html__( 'Meta Source', 'sky-elementor-addons' ),
				'type'    => Controls_Manager::SELECT,
				'options' => [
					'post'         => esc_html__( 'Post', 'sky-elementor-addons' ),
					'taxonomy'     => esc_html__( 'Taxonomy', 'sky-elementor-addons' ),
					'user'         => esc_html__( 'User', 'sky-elementor-addons' ),
					'comment'      => esc_html__( 'Comment', 'sky-elementor-addons' ),
					'options_page' => esc_html__( 'Options Page', 'sky-elementor-addons' ),
				],
				'default' => 'post',
			]
		);

		$this->add_control(
			'sky_acf_field_post_id',
			[
				'label'       => esc_html__( 'Search & Select Post', 'sky-elementor-addons' ),
				'type'        => \Sky_Addons\Includes\Controls\SelectInput\Dynamic_Select::TYPE,
				'multiple'    => false,
				'label_block' => true,
				'query_args' => [
					'query' => 'posts',
				],
				'condition' => [
					'sky_acf_field_source' => 'post',
				],
				'description' => esc_html__( 'Leave blank to use current post', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'sky_acf_field_term_id',
			[
				'label'       => esc_html__( 'Search & Select Term', 'sky-elementor-addons' ),
				'type'        => \Sky_Addons\Includes\Controls\SelectInput\Dynamic_Select::TYPE,
				'multiple'    => false,
				'label_block' => true,
				'query_args' => [
					'query'     => 'terms',
					'post_type' => '_related_post_type',
				],
				'condition' => [
					'sky_acf_field_source' => 'taxonomy',
				],
				'description' => esc_html__( 'Leave blank to use current term', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'sky_acf_field_user_id',
			[
				'label'       => esc_html__( 'Search & Select User', 'sky-elementor-addons' ),
				'type'        => \Sky_Addons\Includes\Controls\SelectInput\Dynamic_Select::TYPE,
				'multiple'    => false,
				'label_block' => true,
				'query_args' => [
					'query' => 'authors',
				],
				'condition' => [
					'sky_acf_field_source' => 'user',
				],
				'description' => esc_html__( 'Leave blank to use current user', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'sky_acf_field_comment_id',
			[
				'label'       => esc_html__( 'Search & Select Comment', 'sky-elementor-addons' ),
				'type'        => \Sky_Addons\Includes\Controls\SelectInput\Dynamic_Select::TYPE,
				'multiple'    => false,
				'label_block' => true,
				'query_args' => [
					'query' => 'comments',
				],
				'condition' => [
					'sky_acf_field_source' => 'comment',
				],
				'description' => esc_html__( 'Leave blank to use current comment', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'sky_acf_field_key',
			[
				'label'  => esc_html__( 'Key', 'sky-elementor-addons' ),
				'type'   => Controls_Manager::SELECT,
				'groups' => self::get_control_options( $this->get_supported_fields() ),
				'condition' => [
					'sky_acf_field_source' => [ 'post', 'taxonomy', 'user', 'comment', 'options_page' ],
				],
			]
		);
	}

	private function extract_meta_key( $input ): string {
		if ( ! is_string( $input ) || '' === $input ) {
			return '';
		}

		$parts = explode( ':', $input, 2 );
		return isset( $parts[1] ) && '' !== $parts[1]
			? trim( $parts[1] )
			: trim( $parts[0] );
	}

	private function get_acf_image_data( $image ) {
		$image_data = [
			'id'  => null,
			'url' => '',
		];

		if ( empty( $image ) ) {
			return $image_data;
		}

		if ( is_array( $image ) ) {
			$image_data['id']  = $image['id'] ?? null;
			$image_data['url'] = $image['url'] ?? '';
		}

		if ( is_numeric( $image ) ) {
			$image_data['id']  = $image;
			$image_data['url'] = wp_get_attachment_image_url( $image, 'full' );
		}

		if ( is_string( $image ) && filter_var( $image, FILTER_VALIDATE_URL ) ) {
			$image_data['url'] = $image;
		}

		return $image_data;
	}

	public function get_value( array $options = [] ) {
		$source     = $this->get_settings_for_display( 'sky_acf_field_source' ) ?? 'post';
		$post_id    = $this->get_settings_for_display( 'sky_acf_field_post_id' ) ?? get_the_ID();
		$term_id    = $this->get_settings_for_display( 'sky_acf_field_term_id' ) ?? get_queried_object_id();
		$user_id    = $this->get_settings_for_display( 'sky_acf_field_user_id' ) ?? get_current_user_id();
		$comment_id = $this->get_settings_for_display( 'sky_acf_field_comment_id' ) ?? get_comment_ID();
		$key        = $this->get_settings_for_display( 'sky_acf_field_key' ) ?? '';
		$value      = '';

		if ( empty( $key ) || ! function_exists( 'get_field' ) ) {
			return '';
		}

		$key = $this->extract_meta_key( $key );

		switch ( $source ) {
			case 'post':
				$post_id = $post_id ? $post_id : get_the_ID();
				// Post ID comes from tag settings: only a post the viewer may read.
				$value = sky_addons_can_render_template( $post_id ) ? get_field( $key, $post_id ) : '';
				break;

			case 'taxonomy':
				$term_id = $term_id ? $term_id : get_queried_object_id();
				// Term ID comes from tag settings: only a term the viewer may see.
				$value   = $this->can_read_term( $term_id ) ? get_field( $key, 'term_' . $term_id ) : '';
				break;

			case 'user':
				$user_id = $user_id ? $user_id : get_current_user_id();
				// User ID comes from tag settings: private data only for an allowed viewer.
				$value   = $this->can_show_private_user_data( $user_id ) ? get_field( $key, 'user_' . $user_id ) : '';
				break;

			case 'comment':
				$comment = get_comment( $comment_id ? $comment_id : get_comment_ID() );
				// Comment ID comes from tag settings: only an approved comment on a post the viewer may read.
				$value   = ( $comment && '1' === (string) $comment->comment_approved && sky_addons_can_render_template( $comment->comment_post_ID ) ) ? get_field( $key, 'comment_' . $comment->comment_ID ) : '';
				break;

			case 'options_page':
				// Site-wide ACF options can hold private settings: admins, or an admin-built page.
				$value = $this->viewer_or_page_author_can( 'manage_options' ) ? get_option( 'options_' . $key ) : '';
				break;
		}
		$images = [];
		if ( is_array( $value ) && ! empty( $value ) ) {
			foreach ( $value as $image ) {
				$images[] = $this->get_acf_image_data( $image );
			}
		}

		return $images;
	}
}
