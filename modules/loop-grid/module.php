<?php

namespace Sky_Addons\Modules\LoopGrid;

use Elementor\Utils;
use Sky_Addons\Base\Module_Base;
use Sky_Addons\Sky_Addons_Plugin;
use Sky_Addons\Modules\LoopGrid\Widgets\Loop_Grid;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Module extends Module_Base {

	public function __construct() {
		parent::__construct();

		add_action( 'wp_ajax_sky_addons_loop_grid_filter', [ $this, 'ajax_filter' ] );
		add_action( 'wp_ajax_nopriv_sky_addons_loop_grid_filter', [ $this, 'ajax_filter' ] );
	}

	public function get_name() {
		return 'loop-grid';
	}

	public function get_widgets() {
		return [
			'Loop_Grid',
		];
	}

	/**
	 * Public read-only AJAX endpoint for Loop Grid category filtering and pagination.
	 * Settings are always read from the saved Elementor document — never from the request.
	 */
	public function ajax_filter() {
		// phpcs:disable WordPress.Security.NonceVerification.Missing -- Public read-only query; nonces break on page-cached sites (see spec § 7).
		$raw_post_id    = isset( $_POST['post_id'] ) && is_scalar( $_POST['post_id'] ) ? sanitize_text_field( wp_unslash( $_POST['post_id'] ) ) : '';
		$raw_element_id = isset( $_POST['element_id'] ) && is_scalar( $_POST['element_id'] ) ? sanitize_text_field( wp_unslash( $_POST['element_id'] ) ) : '';
		$raw_term_id    = isset( $_POST['term_id'] ) && is_scalar( $_POST['term_id'] ) ? sanitize_text_field( wp_unslash( $_POST['term_id'] ) ) : '0';
		$raw_page       = isset( $_POST['page'] ) && is_scalar( $_POST['page'] ) ? sanitize_text_field( wp_unslash( $_POST['page'] ) ) : '1';
		// phpcs:enable WordPress.Security.NonceVerification.Missing

		if (
			! preg_match( '/^\d+$/', $raw_post_id )
			|| ! preg_match( '/^[a-z0-9]{1,20}$/', $raw_element_id )
			|| ! preg_match( '/^\d+$/', $raw_term_id )
			|| ! preg_match( '/^\d+$/', $raw_page )
		) {
			wp_send_json_error( [ 'code' => 'invalid_request' ], 400 );
		}

		$post_id = (int) $raw_post_id;
		$term_id = (int) $raw_term_id;
		$page    = (int) $raw_page;

		if ( $post_id <= 0 || $page < 1 || $page > 1000 ) {
			wp_send_json_error( [ 'code' => 'invalid_request' ], 400 );
		}

		$post = get_post( $post_id );

		if ( ! $post ) {
			wp_send_json_error( [ 'code' => 'not_allowed' ], 403 );
		}

		$is_public = 'publish' === $post->post_status
			&& ! post_password_required( $post )
			&& ( is_post_type_viewable( $post->post_type ) || 'elementor_library' === $post->post_type );

		if ( ! $is_public && ! current_user_can( 'edit_post', $post_id ) ) {
			wp_send_json_error( [ 'code' => 'not_allowed' ], 403 );
		}

		$elementor = Sky_Addons_Plugin::elementor();
		$document  = $elementor->documents->get( $post_id );

		if ( ! $document ) {
			wp_send_json_error( [ 'code' => 'not_found' ], 404 );
		}

		$element_data = Utils::find_element_recursive( $document->get_elements_data(), $raw_element_id );

		if ( empty( $element_data ) || 'sky-loop-grid' !== ( $element_data['widgetType'] ?? '' ) ) {
			wp_send_json_error( [ 'code' => 'not_found' ], 404 );
		}

		$prev_paged = get_query_var( 'paged' );
		$prev_page  = get_query_var( 'page' );

		$elementor->documents->switch_to_document( $document );
		set_query_var( 'paged', $page );
		set_query_var( 'page', 0 );

		try {
			$widget = $elementor->elements_manager->create_element_instance( $element_data );

			if ( ! $widget instanceof Loop_Grid ) {
				wp_send_json_error( [ 'code' => 'not_found' ], 404 );
			}

			$result = $widget->render_filtered( $term_id );
		} finally {
			set_query_var( 'paged', $prev_paged );
			set_query_var( 'page', $prev_page );
			$elementor->documents->restore_document();
		}

		if ( null === $result ) {
			wp_send_json_error( [ 'code' => 'not_found' ], 404 );
		}

		if ( false === $result ) {
			wp_send_json_error( [ 'code' => 'invalid_term' ], 400 );
		}

		wp_send_json_success( $result );
	}
}
