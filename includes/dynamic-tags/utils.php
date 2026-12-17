<?php

namespace Sky_Addons\Includes\Traits;

trait UtilsTrait {

	public function get_atomic_group(): string {
		$groups = $this->get_group();

		if ( is_array( $groups ) && ! empty( $groups ) ) {
			return (string) reset( $groups );
		}

		return is_string( $groups ) ? $groups : '';
	}

	public function get_editor_config() {
		$config = parent::get_editor_config();

		if ( ! $this->should_limit_atomic_to_advanced() ) {
			return $config;
		}

		// Keep Atomic conversion even when legacy-only controls exist.
		$config['force_convert_to_atomic'] = true;

		// In Atomic, show only Advanced controls for post-related tags.
		if ( $this->is_atomic_dynamic_tags_context() ) {
			$controls          = is_array( $config['controls'] ?? null ) ? $config['controls'] : [];
			$advanced_controls = [];

			foreach ( $controls as $name => $control ) {
				$section = $control['section'] ?? '';
				$type    = $control['type'] ?? '';

				if ( 'advanced' === $name || 'advanced' === $section || ( 'section' === $type && 'advanced' === $name ) ) {
					$advanced_controls[ $name ] = $control;
				}
			}

			$config['controls']          = $advanced_controls;
			$config['settings_required'] = ! empty( $advanced_controls );
		}

		return $config;
	}

	protected function should_limit_atomic_to_advanced(): bool {
		$groups = $this->get_group();

		$tag_name                = method_exists( $this, 'get_name' ) ? (string) $this->get_name() : '';
		$site_advanced_only_tags = [
			'sky-addons-site-title',
			'sky-addons-site-tagline',
		];

		if ( in_array( $tag_name, $site_advanced_only_tags, true ) ) {
			return true;
		}

		if ( ! is_array( $groups ) ) {
			return false;
		}

		return in_array( 'sky-addons-post', $groups, true );
	}

	protected function is_atomic_dynamic_tags_context(): bool {
		foreach ( debug_backtrace( DEBUG_BACKTRACE_IGNORE_ARGS ) as $frame ) {
			if (
				! empty( $frame['class'] ) &&
				'Elementor\\Modules\\AtomicWidgets\\DynamicTags\\Dynamic_Tags_Editor_Config' === $frame['class']
			) {
				return true;
			}
		}

		return false;
	}

	protected function advanced_controls() {
		$tag_name = $this->get_name();

		$this->start_controls_section(
			'advanced',
			[
				'label' => esc_html__( 'Advanced', 'sky-elementor-addons' ),
			]
		);

		// Dynamic hook: before core controls
		do_action( "sky_addons/advanced_section/{$tag_name}/before", $this );

		$this->add_control(
			'sky_word_limit',
			[
				'label'       => esc_html__( 'Word Limit', 'sky-elementor-addons' ),
				'type'        => \Elementor\Controls_Manager::NUMBER,
				'default'     => 0,
				'min'         => 0,
				'description' => esc_html__( '0 means no limit', 'sky-elementor-addons' ),
			]
		);

		$this->add_control('before', [
			'label'   => esc_html__( 'Before', 'sky-elementor-addons' ),
			'type'    => \Elementor\Controls_Manager::TEXT,
			'default' => '',
			'ai' => [
				'active' => false,
			],
		]);

		$this->add_control('after', [
			'label'   => esc_html__( 'After', 'sky-elementor-addons' ),
			'type'    => \Elementor\Controls_Manager::TEXT,
			'default' => '',
			'ai' => [
				'active' => false,
			],
		]);

		$this->add_control('fallback', [
			'label'   => esc_html__( 'Fallback', 'sky-elementor-addons' ),
			'type'    => \Elementor\Controls_Manager::TEXT,
			'default' => '',
			'ai' => [
				'active' => false,
			],
		]);

		// Dynamic hook: after core controls
		do_action( "sky_addons/advanced_section/{$tag_name}/after", $this );

		$this->end_controls_section();
	}


	protected function apply_word_limit( $text ) {
		$settings = $this->get_settings();
		$limit    = isset( $settings['sky_word_limit'] ) ? $settings['sky_word_limit'] : 0;
		if ( $limit > 0 ) {
			$limited = wp_trim_words( $text, $limit, '…' );
			return $limited;
		}
		return $text;
	}

	protected function common_product_controls() {
		$this->add_control(
			'sky_product_id',
			[
				'label'       => esc_html__( 'Search & Select Product', 'sky-elementor-addons' ),
				'type'        => \Sky_Addons\Includes\Controls\SelectInput\Dynamic_Select::TYPE,
				'multiple'    => false,
				'label_block' => true,
				'description' => esc_html__( 'Leave blank to use current product', 'sky-elementor-addons' ),
				'query_args' => [
					'query'     => 'posts',
					'post_type' => 'product',
				],
			]
		);
	}
	protected function common_post_controls() {
		$this->add_control(
			'sky_post_type',
			[
				'label'   => esc_html__( 'Post Type', 'sky-elementor-addons' ),
				'type'    => \Elementor\Controls_Manager::SELECT,
				'options' => [
					'current'  => esc_html__( 'Current Post', 'sky-elementor-addons' ),
					'selected' => esc_html__( 'Selected Post', 'sky-elementor-addons' ),
				],
				'default' => 'current',
			]
		);

		$this->add_control(
			'sky_posts_selected_id',
			[
				'label'       => esc_html__( 'Search & Select Post', 'sky-elementor-addons' ),
				'type'        => \Sky_Addons\Includes\Controls\SelectInput\Dynamic_Select::TYPE,
				'multiple'    => false,
				'label_block' => true,
				'query_args' => [
					'query' => 'posts',
				],
				'condition' => [
					'sky_post_type' => 'selected',
				],
			]
		);
	}

	protected function common_term_controls() {
		$this->add_control(
			'sky_selected_term_id',
			[
				'label'       => esc_html__( 'Search & Select Term', 'sky-elementor-addons' ),
				'type'        => \Sky_Addons\Includes\Controls\SelectInput\Dynamic_Select::TYPE,
				'multiple'    => false,
				'label_block' => true,
				'query_args' => [
					'query'     => 'terms',
					'post_type' => '_related_post_type',
				],
			]
		);
	}

	protected function common_user_controls() {
		$this->add_control(
			'sky_selected_user_id',
			[
				'label'       => esc_html__( 'Search & Select User', 'sky-elementor-addons' ),
				'type'        => \Sky_Addons\Includes\Controls\SelectInput\Dynamic_Select::TYPE,
				'multiple'    => false,
				'label_block' => true,
				'query_args' => [
					'query' => 'authors',
				],
			]
		);
	}

	protected function fallback_control() {
		$this->add_control(
			'fallback',
			[
				'label' => esc_html__( 'Fallback', 'sky-elementor-addons' ),
				'ai' => [
					'active' => false,
				],
			]
		);
	}

	/**
	 * Post ID for post tags. A selected ID comes from tag settings, so it is used only
	 * when the viewer may read that post (published, or readable by them); otherwise 0.
	 */
	protected function get_post_id() {
		$settings = $this->get_settings();
		if ( ! empty( $settings['sky_post_type'] ) && 'selected' === $settings['sky_post_type'] && ! empty( $settings['sky_posts_selected_id'] ) ) {
			$post_id = $settings['sky_posts_selected_id'];
			return sky_addons_can_render_template( $post_id ) ? $post_id : 0;
		}
		return get_the_ID();
	}

	/**
	 * Term ID for term tags. Comes from tag settings, so only a term the viewer may see.
	 */
	protected function get_term_id() {
		$settings = $this->get_settings();

		if ( empty( $settings['sky_selected_term_id'] ) || ! $this->can_read_term( $settings['sky_selected_term_id'] ) ) {
			return;
		}

		return $settings['sky_selected_term_id'];
	}

	/**
	 * Whether a term may be shown: terms of public taxonomies, or of a private taxonomy when
	 * the viewer (or, on the front end, the page author) may manage its terms.
	 *
	 * @param int $term_id Term ID from tag settings.
	 * @return bool
	 */
	protected function can_read_term( $term_id ) {
		$term = get_term( absint( $term_id ) );

		if ( ! $term || is_wp_error( $term ) ) {
			return false;
		}

		$taxonomy = get_taxonomy( $term->taxonomy );

		if ( ! $taxonomy ) {
			return false;
		}

		return $taxonomy->public || $taxonomy->publicly_queryable || $this->viewer_or_page_author_can( $taxonomy->cap->manage_terms );
	}

	protected function get_user_id() {
		$user_id = $this->get_settings( 'sky_selected_user_id' );

		if ( empty( $user_id ) ) {
			return get_current_user_id();
		}

		return $user_id;
	}

	/**
	 * Whether the viewer, or on the public front end the author of the page holding the tag,
	 * has a capability.
	 *
	 * Tag settings are written by whoever edits the page, so a Contributor could point a tag
	 * at someone else's private data. In the editor, preview and AJAX the viewer is the one
	 * who wrote the settings, so only the viewer's own rights count there. On a published page
	 * the settings were saved by its author, so an admin-built page keeps working for visitors.
	 *
	 * @param string $capability Capability, e.g. 'edit_user', 'edit_post'.
	 * @param mixed  ...$args    Object ID for meta capabilities.
	 * @return bool
	 */
	protected function viewer_or_page_author_can( $capability, ...$args ) {
		if ( current_user_can( $capability, ...$args ) ) {
			return true;
		}

		$elementor = \Elementor\Plugin::$instance;
		if ( wp_doing_ajax() || is_preview() || $elementor->editor->is_edit_mode() || $elementor->preview->is_preview_mode() ) {
			return false;
		}

		$document  = $elementor->documents->get_current();
		$source_id = $document ? $document->get_main_id() : get_the_ID();
		$author_id = $source_id ? (int) get_post_field( 'post_author', $source_id ) : 0;

		return $author_id && user_can( $author_id, $capability, ...$args );
	}

	/**
	 * Whether a user's private data (email, login, user meta) may be printed by this tag:
	 * the viewer's own data, or a user the viewer (or page author, see above) may edit.
	 *
	 * @param int $user_id Target user ID.
	 * @return bool
	 */
	protected function can_show_private_user_data( $user_id ) {
		$user_id = absint( $user_id );

		if ( ! $user_id ) {
			return false;
		}

		return get_current_user_id() === $user_id || $this->viewer_or_page_author_can( 'edit_user', $user_id );
	}

	/**
	 * Whether a free-text meta key may be read: protected keys (leading underscore) and login
	 * sessions only for someone who may edit the object (viewer, or page author on the front end).
	 *
	 * @param string $meta_type  'post', 'term' or 'user'.
	 * @param string $meta_key   Key from tag settings.
	 * @param int    $object_id  Object the meta belongs to.
	 * @return bool
	 */
	protected function can_read_meta_key( $meta_type, $meta_key, $object_id ) {
		if ( 'session_tokens' === $meta_key ) {
			return false;
		}

		if ( ! is_protected_meta( $meta_key, $meta_type ) ) {
			return true;
		}

		return $this->viewer_or_page_author_can( 'edit_' . $meta_type, absint( $object_id ) );
	}

	/**
	 * Encode shortcode brackets so visitor input printed by a tag is never run by do_shortcode().
	 *
	 * @param string $text Text that came from the request.
	 * @return string
	 */
	protected function neutralize_shortcodes( $text ) {
		return sky_addons_neutralize_shortcodes( $text );
	}

	protected function get_product_id(): ?int {
		$settings   = $this->get_settings();
		$product_id = $settings['sky_product_id'] ?? null;

		if ( ! $product_id ) {
			$product_id = get_the_ID();
		}

		if ( ! $product_id || get_post_type( $product_id ) !== 'product' ) {
			return null;
		}

		// A selected ID comes from tag settings: only a product the viewer may read.
		if ( ! sky_addons_can_render_template( $product_id ) ) {
			return null;
		}

		return (int) $product_id;
	}

	/**
	 * @param array $types
	 *
	 * @return array
	 */
	public static function get_control_options( $types ) {
		// ACF >= 5.0.0
		if ( function_exists( 'acf_get_field_groups' ) ) {
			$acf_groups = acf_get_field_groups();
		} else {
			$acf_groups = apply_filters( 'acf/get_field_groups', [] );
		}

		$groups = [];

		$options_page_groups_ids = [];

		if ( function_exists( 'acf_options_page' ) ) {
			$pages = acf_options_page()->get_pages();
			foreach ( $pages as $slug => $page ) {
				$options_page_groups = acf_get_field_groups( [
					'options_page' => $slug,
				] );

				foreach ( $options_page_groups as $options_page_group ) {
					$options_page_groups_ids[] = $options_page_group['ID'];
				}
			}
		}

		foreach ( $acf_groups as $acf_group ) {
			// ACF >= 5.0.0
			if ( function_exists( 'acf_get_fields' ) ) {
				if ( isset( $acf_group['ID'] ) && ! empty( $acf_group['ID'] ) ) {
					$fields = acf_get_fields( $acf_group['ID'] );
				} else {
					$fields = acf_get_fields( $acf_group );
				}
			} else {
				$fields = apply_filters( 'acf/field_group/get_fields', [], $acf_group['id'] );
			}

			$options = [];

			if ( ! is_array( $fields ) ) {
				continue;
			}

			$has_option_page_location = in_array( $acf_group['ID'], $options_page_groups_ids, true );
			$is_only_options_page     = $has_option_page_location && 1 === count( $acf_group['location'] );

			foreach ( $fields as $field ) {
				if ( ! in_array( $field['type'], $types, true ) ) {
					continue;
				}

				// Use group ID for unique keys
				if ( $has_option_page_location ) {
					$key             = 'options:' . $field['name'];
					$options[ $key ] = esc_html__( 'Options', 'sky-elementor-addons' ) . ':' . $field['label'];
					if ( $is_only_options_page ) {
						continue;
					}
				}

				$key             = $field['key'] . ':' . $field['name'];
				$options[ $key ] = $field['label'];
			}

			if ( empty( $options ) ) {
				continue;
			}

			if ( 1 === count( $options ) ) {
				$options = [ -1 => ' -- ' ] + $options;
			}

			$groups[] = [
				'label'   => $acf_group['title'],
				'options' => $options,
			];
		} // End foreach().

		return $groups;
	}
}
