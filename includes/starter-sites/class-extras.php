<?php

namespace Sky_Addons\Starter_Sites;

defined( 'ABSPATH' ) || exit;

/**
 * What a ready website needs that Elementor's zip does not carry: the custom
 * post types, taxonomies and field groups of Secure Custom Fields, and the
 * Contact Form 7 form. See `.ai/features/starter-sites/00-spec.md` § 8b.
 *
 * Everything goes in through the other plugin's own functions, so their caches stay right.
 */
class Extras {

	const MAX_FILE_SIZE = MB_IN_BYTES;

	/**
	 * Most items of one kind a file may hold: SCF kind => [ limit, SCF post type ].
	 */
	const SCF_KINDS = [
		'post_types'   => [ 20, 'acf-post-type' ],
		'taxonomies'   => [ 20, 'acf-taxonomy' ],
		'field_groups' => [ 50, 'acf-field-group' ],
	];

	const MAX_FORMS = 10;

	/**
	 * Download and check the extras file of a kit.
	 *
	 * @param array $kit Normalized kit.
	 *
	 * @return array|\WP_Error Checked extras. Empty `scf` and `cf7` when the kit has none.
	 */
	public static function load( array $kit ) {
		$empty = [
			'scf' => array_fill_keys( array_keys( self::SCF_KINDS ), [] ),
			'cf7' => [],
		];

		if ( '' === $kit['extras_url'] ) {
			return $empty;
		}

		$file = Kits_Api::download_file( $kit, $kit['extras_url'], $kit['extras_sha256'], self::MAX_FILE_SIZE );

		if ( is_wp_error( $file ) ) {
			return $file;
		}

		$data = json_decode( (string) file_get_contents( $file ), true ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- A local temporary file.
		wp_delete_file( $file );

		$bad = new \WP_Error( 'sky_extras_file', esc_html__( 'The ready website has a damaged settings file. Please try again later.', 'sky-elementor-addons' ) );

		if ( ! is_array( $data ) ) {
			return $bad;
		}

		$extras = $empty;

		foreach ( self::SCF_KINDS as $kind => $config ) {
			$items = isset( $data['scf'][ $kind ] ) ? $data['scf'][ $kind ] : [];

			if ( ! is_array( $items ) || count( $items ) > $config[0] ) {
				return $bad;
			}

			foreach ( $items as $item ) {
				if ( ! is_array( $item ) || empty( $item['key'] ) || ! is_string( $item['key'] ) ) {
					return $bad;
				}

				unset( $item['ID'] );
				$extras['scf'][ $kind ][] = $item;
			}
		}

		$forms = isset( $data['cf7'] ) ? $data['cf7'] : [];

		if ( ! is_array( $forms ) || count( $forms ) > self::MAX_FORMS ) {
			return $bad;
		}

		foreach ( $forms as $form ) {
			if ( ! is_array( $form ) || empty( $form['id'] ) || empty( $form['form'] ) || ! is_string( $form['form'] ) ) {
				return $bad;
			}

			$extras['cf7'][] = [
				'id'     => absint( $form['id'] ),
				'title'  => isset( $form['title'] ) && is_string( $form['title'] ) ? sanitize_text_field( $form['title'] ) : 'Contact',
				'form'   => $form['form'],
				'locale' => isset( $form['locale'] ) && is_string( $form['locale'] ) ? sanitize_key( $form['locale'] ) : '',
			];
		}

		if ( ( array_filter( $extras['scf'] ) && ! function_exists( 'acf_import_internal_post_type' ) ) || ( $extras['cf7'] && ! function_exists( 'wpcf7_save_contact_form' ) ) ) {
			return new \WP_Error( 'sky_extras_plugin', esc_html__( 'A plugin this ready website needs is not active.', 'sky-elementor-addons' ) );
		}

		return $extras;
	}

	/**
	 * Create the definitions and forms. Call while `Session::track()` is on, so
	 * every post that is created here is removed with the import.
	 *
	 * @param array $extras Result of `load()`.
	 *
	 * @return array Demo form id => new form id.
	 */
	public static function apply( array $extras ) {
		foreach ( $extras['scf']['post_types'] as $item ) {
			$slug = isset( $item['post_type'] ) ? (string) $item['post_type'] : '';

			if ( '' !== $slug && ! post_type_exists( $slug ) && ! acf_get_internal_post_type( $item['key'], 'acf-post-type' ) ) {
				acf_import_internal_post_type( $item, 'acf-post-type' );
			}
		}

		foreach ( $extras['scf']['taxonomies'] as $item ) {
			$slug = isset( $item['taxonomy'] ) ? (string) $item['taxonomy'] : '';

			if ( '' !== $slug && ! taxonomy_exists( $slug ) && ! acf_get_internal_post_type( $item['key'], 'acf-taxonomy' ) ) {
				acf_import_internal_post_type( $item, 'acf-taxonomy' );
			}
		}

		foreach ( $extras['scf']['field_groups'] as $item ) {
			if ( ! acf_get_field_group( $item['key'] ) ) {
				acf_import_field_group( $item );
			}
		}

		$forms = [];

		foreach ( $extras['cf7'] as $form ) {
			// Only the title and the fields: mail settings stay Contact Form 7's defaults (the site admin).
			$created = wpcf7_save_contact_form(
				[
					'title'  => $form['title'],
					'locale' => $form['locale'],
					'form'   => $form['form'],
				]
			);

			if ( $created && $created->id() ) {
				$forms[ $form['id'] ] = (int) $created->id();
			}
		}

		return $forms;
	}

	/**
	 * Point the Sky Contact Form 7 widgets of the imported documents at the new forms.
	 *
	 * @param int[] $post_ids Imported posts.
	 * @param array $forms    Demo form id => new form id.
	 */
	public static function remap_forms( array $post_ids, array $forms ) {
		if ( ! $forms ) {
			return;
		}

		foreach ( $post_ids as $post_id ) {
			$data = get_post_meta( $post_id, '_elementor_data', true );

			if ( ! is_string( $data ) || false === strpos( $data, 'sky-cf7' ) ) {
				continue;
			}

			$elements = json_decode( $data, true );

			if ( ! is_array( $elements ) ) {
				continue;
			}

			$changed  = false;
			$elements = self::remap_elements( $elements, $forms, $changed );

			$json = $changed ? wp_json_encode( $elements ) : false;

			// Never write an empty value: a failed encode would wipe the page.
			if ( $json ) {
				// Elementor stores this meta slashed; wp_slash() keeps the JSON intact through update_post_meta().
				update_post_meta( $post_id, '_elementor_data', wp_slash( $json ) );
			}
		}
	}

	private static function remap_elements( array $elements, array $forms, &$changed ) {
		foreach ( $elements as &$element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( isset( $element['widgetType'], $element['settings']['form_id'] ) && 'sky-cf7' === $element['widgetType'] && isset( $forms[ (int) $element['settings']['form_id'] ] ) ) {
				$element['settings']['form_id'] = (string) $forms[ (int) $element['settings']['form_id'] ];
				$changed                        = true;
			}

			if ( ! empty( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$element['elements'] = self::remap_elements( $element['elements'], $forms, $changed );
			}
		}

		return $elements;
	}

	/**
	 * Switch on the forms a kit brought in demo mode.
	 *
	 * The demos keep "Temporarily Stop Submissions" on so visitors cannot send real messages, and the
	 * export copies it into the kit. On the user's site the forms must send (spec § 7, item 5).
	 *
	 * @param int[] $post_ids Imported posts (pages and Theme Builder parts).
	 */
	public static function open_forms( array $post_ids ) {
		foreach ( $post_ids as $post_id ) {
			$data = get_post_meta( $post_id, '_elementor_data', true );

			if ( ! is_string( $data ) || false === strpos( $data, '"temp_stop":"yes"' ) ) {
				continue;
			}

			$elements = json_decode( $data, true );

			if ( ! is_array( $elements ) ) {
				continue;
			}

			$changed  = false;
			$elements = self::open_elements( $elements, $changed );

			$json = $changed ? wp_json_encode( $elements ) : false;

			// Never write an empty value: a failed encode would wipe the page.
			if ( $json ) {
				update_post_meta( $post_id, '_elementor_data', wp_slash( $json ) );
			}
		}
	}

	private static function open_elements( array $elements, &$changed ) {
		foreach ( $elements as &$element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			// Form Builder only: Login and Register stay as the kit made them, so an import can never
			// open user registration on its own.
			if ( isset( $element['widgetType'], $element['settings']['temp_stop'] )
				&& 'sky-form-builder' === $element['widgetType']
				&& 'yes' === $element['settings']['temp_stop'] ) {
				$element['settings']['temp_stop'] = '';
				$changed                          = true;
			}

			if ( ! empty( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$element['elements'] = self::open_elements( $element['elements'], $changed );
			}
		}

		return $elements;
	}

	/**
	 * Delete a Secure Custom Fields definition through SCF itself.
	 *
	 * @param \WP_Post $post Post to delete.
	 *
	 * @return bool False when the post is not a definition: the caller deletes it the normal way.
	 */
	public static function delete_definition( $post ) {
		if ( 'acf-field-group' === $post->post_type && function_exists( 'acf_delete_field_group' ) ) {
			return (bool) acf_delete_field_group( $post->ID );
		}

		if ( in_array( $post->post_type, [ 'acf-post-type', 'acf-taxonomy' ], true ) && function_exists( 'acf_delete_internal_post_type' ) ) {
			return (bool) acf_delete_internal_post_type( $post->ID, $post->post_type );
		}

		return false;
	}
}
