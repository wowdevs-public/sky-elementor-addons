<?php

namespace Sky_Addons\Modules\LoopGrid\Widgets;

use Elementor\Controls_Manager;
use Elementor\Group_Control_Background;
use Elementor\Group_Control_Border;
use Elementor\Group_Control_Typography;
use Elementor\Widget_Base;
use Elementor\Repeater;

use Sky_Addons\Traits\Global_Widget_Controls;
use Sky_Addons\Sky_Addons_Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use Sky_Addons\Includes\Controls\GroupQuery\Group_Control;
use Sky_Addons\Includes\Controls\SelectInput\Dynamic_Select;

class Loop_Grid extends Widget_Base {

	use Group_Control;
	use Global_Widget_Controls;

	protected $item_link               = '';
	protected $item_id                 = '';
	protected $_query                  = null;
	private $counter                   = 0;
	private $cached_settings           = null;
	private $alternate_templates_cache = null;
	private $filter_term_id            = 0;
	private $is_filter_request         = false;
	private $printed_template_css      = [];
	private $filter_terms_cache        = null;

	/**
	 * Sources the filter cannot rebuild inside an AJAX request (no main query / current post there).
	 */
	const FILTER_EXCLUDED_SOURCES = [ 'manual_selection', 'current_query', '_related_post_type' ];

	/**
	 * Deep link URL key used when the saved one is empty, malformed or a WordPress query var.
	 */
	const FILTER_URL_KEY = 'sa-filter';

	public function get_name() {
		return 'sky-loop-grid';
	}

	public function get_title() {
		return esc_html__( 'Loop Grid', 'sky-elementor-addons' );
	}

	public function get_icon() {
		return 'sky-icon-loop-grid';
	}

	public function get_categories() {
		return [ 'sky-elementor-addons' ];
	}

	public function get_keywords() {
		return [ 'loop', 'grid', 'post', 'query', 'archive', 'sky' ];
	}

	public function get_query() {
		return $this->_query;
	}

	public function get_style_depends() {
		if ( sky_addons_editor_mode() ) {
			return [ 'sky-addons-styles' ];
		}
		return [ 'sa-loop-grid' ];
	}

	public function get_script_depends() {
		if ( sky_addons_editor_mode() ) {
			return [ 'sky-addons-scripts' ];
		}
		return [ 'sa-loop-grid' ];
	}

	/**
	 * Get cached settings to avoid multiple calls
	 */
	private function get_cached_settings() {
		if ( null === $this->cached_settings ) {
			$this->cached_settings = $this->get_settings_for_display();
		}
		return $this->cached_settings;
	}

	/**
	 * Get processed alternate templates with validation
	 */
	private function get_alternate_templates_cache() {
		if ( null === $this->alternate_templates_cache ) {
			$settings                        = $this->get_cached_settings();
			$this->alternate_templates_cache = [];

			if ( 'yes' === $settings['alternate_template'] && ! empty( $settings['alternate_templates'] ) ) {
				foreach ( $settings['alternate_templates'] as $alternate ) {
					if ( ! empty( $alternate['template_id'] ) ) {
						$this->alternate_templates_cache[] = [
							'template_id'     => $alternate['template_id'],
							'repeat_template' => ! empty( $alternate['repeat_template'] ) ? max( 1, (int) $alternate['repeat_template'] ) : 1,
							'show_once'       => $alternate['show_once'] ?? 'yes',
							'_id'             => $alternate['_id'] ?? '',
						];
					}
				}
			}
		}
		return $this->alternate_templates_cache;
	}

	public function has_widget_inner_wrapper(): bool {
		return ! \Elementor\Plugin::$instance->experiments->is_feature_active( 'e_optimized_markup' );
	}

	protected function register_controls() {

		$this->start_controls_section(
			'section_counter_layout',
			[
				'label' => esc_html__( 'Layout', 'sky-elementor-addons' ),
				'tab'   => Controls_Manager::TAB_CONTENT,
			]
		);

		$this->add_control(
			'template_id',
			[
				'label'       => __( 'Select Template', 'sky-elementor-addons' ),
				'placeholder' => __( 'Type and select template', 'sky-elementor-addons' ),
				'type'        => Dynamic_Select::TYPE,
				'label_block' => true,
				'query_args'  => [
					'query' => 'elementor_dynamic_loop_template',
				],
			]
		);

		$this->add_responsive_control(
			'columns',
			[
				'label'           => __( 'Columns', 'sky-elementor-addons' ),
				'type'            => Controls_Manager::SELECT,
				'desktop_default' => 3,
				'tablet_default'  => 2,
				'mobile_default'  => 1,
				'options'         => [
					1  => '1',
					2  => '2',
					3  => '3',
					4  => '4',
					5  => '5',
					6  => '6',
					7  => '7',
					8  => '8',
					9  => '9',
					10 => '10',
					11 => '11',
					12 => '12',
				],
				'selectors'       => [
					'{{WRAPPER}} .sa-loop-grid' => 'display: grid; grid-row-gap: 16px; grid-column-gap: 16px; grid-template-columns: repeat({{SIZE}}, 1fr);',
				],
			]
		);

		$this->add_responsive_control(
			'row_gap',
			[
				'label'      => esc_html__( 'Row Gap', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em' ],
				'range'      => [
					'px' => [
						'min' => 0,
						'max' => 50,
					],
				],
				'default'    => [
					'size' => 16,
					'unit' => 'px',
				],
				'selectors'  => [
					'{{WRAPPER}} .sa-loop-grid' => 'grid-row-gap: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'column_gap',
			[
				'label'      => esc_html__( 'Column Gap', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em' ],
				'range'      => [
					'px' => [
						'min' => 0,
						'max' => 50,
					],
				],
				'default'    => [
					'size' => 16,
					'unit' => 'px',
				],
				'selectors'  => [
					'{{WRAPPER}} .sa-loop-grid' => 'grid-column-gap: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_control(
			'alternate_template',
			[
				'label'              => esc_html__( 'Apply an alternate template', 'sky-elementor-addons' ),
				'type'               => Controls_Manager::SWITCHER,
				'label_off'          => esc_html__( 'Off', 'sky-elementor-addons' ),
				'label_on'           => esc_html__( 'On', 'sky-elementor-addons' ),
				'condition'          => [
					'posts_per_page!' => 1,
					'template_id!'    => '',
				],
				'render_type'        => 'template',
				'frontend_available' => true,
				'separator'          => 'before',
			]
		);

		$repeater = new Repeater();

		$repeater->add_control(
			'template_id',
			[
				'label'              => __( 'Choose a template', 'sky-elementor-addons' ),
				'placeholder'        => __( 'Type and select template', 'sky-elementor-addons' ),
				'type'               => Dynamic_Select::TYPE,
				'label_block'        => true,
				'query_args'         => [
					'query' => 'elementor_dynamic_loop_template',
				],
				'frontend_available' => true,
			]
		);

		$repeater->add_control(
			'repeat_template',
			[
				'label'     => esc_html__( 'Position in grid', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::NUMBER,
				'condition' => [
					'template_id!' => '',
				],
			]
		);

		$repeater->add_control(
			'repeat_template_note',
			[
				'type'            => Controls_Manager::RAW_HTML,
				'raw'             => esc_html__( 'Note: Repeat the alternate template once every chosen number of items.', 'sky-elementor-addons' ),
				'content_classes' => 'elementor-descriptor',
				'condition'       => [
					'template_id!' => '',
				],
			]
		);

		$repeater->add_control(
			'show_once',
			[
				'label'       => esc_html__( 'Apply Once', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::SWITCHER,
				'default'     => 'yes',
				'label_off'   => esc_html__( 'No', 'sky-elementor-addons' ),
				'label_on'    => esc_html__( 'Yes', 'sky-elementor-addons' ),
				'condition'   => [
					'template_id!' => '',
				],
				'render_type' => 'template',
			]
		);

		$repeater->add_responsive_control(
			'column_span',
			[
				'label'     => esc_html__( 'Column Span', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SELECT,
				'default'   => '1',
				'options'   => [
					'1'  => esc_html__( '1', 'sky-elementor-addons' ),
					'2'  => esc_html__( '2', 'sky-elementor-addons' ),
					'3'  => esc_html__( '3', 'sky-elementor-addons' ),
					'4'  => esc_html__( '4', 'sky-elementor-addons' ),
					'5'  => esc_html__( '5', 'sky-elementor-addons' ),
					'6'  => esc_html__( '6', 'sky-elementor-addons' ),
					'7'  => esc_html__( '7', 'sky-elementor-addons' ),
					'8'  => esc_html__( '8', 'sky-elementor-addons' ),
					'9'  => esc_html__( '9', 'sky-elementor-addons' ),
					'10' => esc_html__( '10', 'sky-elementor-addons' ),
					'11' => esc_html__( '11', 'sky-elementor-addons' ),
					'12' => esc_html__( '12', 'sky-elementor-addons' ),
				],
				'condition' => [
					'template_id!' => '',
				],
				'selectors' => [
					'{{WRAPPER}} {{CURRENT_ITEM}}' => 'grid-column: span min( {{VALUE}}, var(--grid-columns) );',
				],
			]
		);

		$repeater->add_control(
			'column_span_note',
			[
				'type'            => Controls_Manager::RAW_HTML,
				'raw'             => esc_html__( 'Note: Item will span across a number of columns.', 'sky-elementor-addons' ),
				'content_classes' => 'elementor-descriptor',
				'condition'       => [
					'template_id!' => '',
				],
			]
		);

		$this->add_control(
			'alternate_templates',
			[
				'label'       => esc_html__( 'Alternate Templates', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::REPEATER,
				'fields'      => $repeater->get_controls(),
				'condition'   => [
					'alternate_template' => 'yes',
				],
				'title_field' => esc_html__( 'Alternate Template', 'sky-elementor-addons' ),
			]
		);

		$this->end_controls_section();

		$this->start_controls_section(
			'section_post_query_builder',
			[
				'label' => __( 'Query', 'sky-elementor-addons' ),
				'tab'   => Controls_Manager::TAB_CONTENT,
			]
		);
		$this->register_query_builder_controls();

		$this->update_control(
			'posts_per_page',
			[
				'default' => 6,
			]
		);

		$this->end_controls_section();

		$this->start_controls_section(
			'section_additional',
			[
				'label' => esc_html__( 'Additional', 'sky-elementor-addons' ),
				'tab'   => Controls_Manager::TAB_CONTENT,
			]
		);

		$this->add_control(
			'show_pagination',
			[
				'label'     => esc_html__( 'Show Pagination', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SWITCHER,
				'separator' => 'before',
			]
		);

		$this->end_controls_section();

		$this->register_filter_controls();
		$this->register_filter_style_controls();

		/*
		 * Global Pagination
		 *
		 */
		$this->register_post_pagination_controls_style();
	}

	/**
	 * Public taxonomies for the Filter taxonomy select — the same set the Terms picker lists.
	 *
	 * @return array
	 */
	private function get_filter_taxonomy_options() {
		$options = [];

		foreach ( get_taxonomies( [ 'public' => true ], 'objects' ) as $taxonomy ) {
			$options[ $taxonomy->name ] = $taxonomy->label . ' (' . $taxonomy->name . ')';
		}

		return $options;
	}

	protected function register_filter_controls() {
		$this->start_controls_section(
			'section_filter',
			[
				'label'     => esc_html__( 'Filter', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'tab'       => Controls_Manager::TAB_CONTENT,
				'condition' => [
					'posts_source!' => self::FILTER_EXCLUDED_SOURCES,
				],
			]
		);

		$this->add_control(
			'filter_show',
			[
				'label' => esc_html__( 'Show Filter', 'sky-elementor-addons' ),
				'type'  => Controls_Manager::SWITCHER,
			]
		);

		$this->add_control(
			'filter_taxonomy',
			[
				'label'       => esc_html__( 'Taxonomy', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::SELECT,
				'options'     => $this->get_filter_taxonomy_options(),
				'default'     => 'category',
				'label_block' => true,
				'description' => esc_html__( 'Pick a taxonomy of the selected Source post type.', 'sky-elementor-addons' ),
				'condition'   => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_hide_all',
			[
				'label'     => esc_html__( 'Hide "All" Tab', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SWITCHER,
				'condition' => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_all_text',
			[
				'label'     => esc_html__( 'All Text', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::TEXT,
				'default'   => esc_html__( 'All', 'sky-elementor-addons' ),
				'dynamic'   => [ 'active' => true ],
				'condition' => [
					'filter_show'      => 'yes',
					'filter_hide_all!' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_include_terms',
			[
				'label'       => esc_html__( 'Include Terms', 'sky-elementor-addons' ),
				'type'        => Dynamic_Select::TYPE,
				'multiple'    => true,
				'label_block' => true,
				'placeholder' => esc_html__( 'All terms', 'sky-elementor-addons' ),
				'query_args'  => [
					'query'        => 'terms',
					'widget_props' => [
						'post_type' => 'posts_source',
					],
				],
				'condition'   => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_exclude_terms',
			[
				'label'       => esc_html__( 'Exclude Terms', 'sky-elementor-addons' ),
				'type'        => Dynamic_Select::TYPE,
				'multiple'    => true,
				'label_block' => true,
				'placeholder' => esc_html__( 'Type and select terms', 'sky-elementor-addons' ),
				'query_args'  => [
					'query'        => 'terms',
					'widget_props' => [
						'post_type' => 'posts_source',
					],
				],
				'condition'   => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_default_term',
			[
				'label'       => esc_html__( 'Default Tab', 'sky-elementor-addons' ),
				'type'        => Dynamic_Select::TYPE,
				'label_block' => true,
				'placeholder' => esc_html__( 'All (or the first term)', 'sky-elementor-addons' ),
				'description' => esc_html__( 'Tab active when the page loads. Must be one of the shown tabs.', 'sky-elementor-addons' ),
				'query_args'  => [
					'query'        => 'terms',
					'widget_props' => [
						'post_type' => 'posts_source',
					],
				],
				'condition'   => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_hide_empty',
			[
				'label'     => esc_html__( 'Hide Empty', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SWITCHER,
				'default'   => 'yes',
				'condition' => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_top_level',
			[
				'label'       => esc_html__( 'Top-Level Terms Only', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::SWITCHER,
				'description' => esc_html__( 'Hide child terms. A parent tab still shows its children\'s posts.', 'sky-elementor-addons' ),
				'condition'   => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_show_count',
			[
				'label'     => esc_html__( 'Show Post Count', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SWITCHER,
				'condition' => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_orderby',
			[
				'label'     => esc_html__( 'Order By', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SELECT,
				'default'   => 'name',
				'options'   => [
					'name'    => esc_html__( 'Name', 'sky-elementor-addons' ),
					'slug'    => esc_html__( 'Slug', 'sky-elementor-addons' ),
					'count'   => esc_html__( 'Post Count', 'sky-elementor-addons' ),
					'term_id' => esc_html__( 'Date Created', 'sky-elementor-addons' ),
					'include' => esc_html__( 'Manual (Include order)', 'sky-elementor-addons' ),
				],
				'condition' => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_order',
			[
				'label'     => esc_html__( 'Order', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SELECT,
				'default'   => 'ASC',
				'options'   => [
					'ASC'  => esc_html__( 'Ascending', 'sky-elementor-addons' ),
					'DESC' => esc_html__( 'Descending', 'sky-elementor-addons' ),
				],
				'condition' => [
					'filter_show'     => 'yes',
					'filter_orderby!' => 'include',
				],
			]
		);

		$this->add_responsive_control(
			'filter_visible_limit',
			[
				'label'          => esc_html__( 'Visible Tabs', 'sky-elementor-addons' ),
				'type'           => Controls_Manager::NUMBER,
				'min'            => 0,
				'max'            => 50,
				'default'        => 8,
				'tablet_default' => 6,
				'mobile_default' => 4,
				'separator'      => 'before',
				'description'    => esc_html__( 'Tabs shown before the "+ more" toggle. Empty = same as the larger device, 0 = show all.', 'sky-elementor-addons' ),
				// JS reads this var, so Elementor's breakpoints (custom ones too) pick the value per device.
				'selectors'      => [
					'{{WRAPPER}} .sa-loop-grid-filter' => '--sa-lgf-limit: {{VALUE}};',
				],
				'condition'      => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_more_text',
			[
				'label'       => esc_html__( 'Show More Text', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::TEXT,
				'default'     => esc_html__( '+{count} more', 'sky-elementor-addons' ),
				'description' => esc_html__( 'Use {count} to display the number of hidden tabs.', 'sky-elementor-addons' ),
				'dynamic'     => [ 'active' => true ],
				'condition'   => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_less_text',
			[
				'label'     => esc_html__( 'Show Less Text', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::TEXT,
				'default'   => esc_html__( 'Show less', 'sky-elementor-addons' ),
				'dynamic'   => [ 'active' => true ],
				'condition' => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_no_results_text',
			[
				'label'       => esc_html__( 'No Results Text', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::TEXT,
				'default'     => esc_html__( 'No posts found.', 'sky-elementor-addons' ),
				'label_block' => true,
				'dynamic'     => [ 'active' => true ],
				'separator'   => 'before',
				'condition'   => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_deep_link',
			[
				'label'       => esc_html__( 'Tab in URL', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::SWITCHER,
				'description' => esc_html__( 'Adds the active tab to the address (e.g. ?sa-filter=puzzle) so it can be shared and the Back button restores it.', 'sky-elementor-addons' ),
				'condition'   => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_url_key',
			[
				'label'       => esc_html__( 'URL Key', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::TEXT,
				'default'     => 'sa-filter',
				'placeholder' => 'sa-filter',
				'description' => esc_html__( 'Lowercase letters, numbers, - and _. Use a different key for each grid on the same page.', 'sky-elementor-addons' ),
				'condition'   => [
					'filter_show'      => 'yes',
					'filter_deep_link' => 'yes',
				],
			]
		);

		$this->add_control(
			'filter_editor_note',
			[
				'type'            => Controls_Manager::RAW_HTML,
				'raw'             => esc_html__( 'Filtering runs on the live page. In the editor the tabs are a preview.', 'sky-elementor-addons' ),
				'content_classes' => 'elementor-descriptor',
				'condition'       => [
					'filter_show' => 'yes',
				],
			]
		);

		$this->end_controls_section();
	}

	protected function register_filter_style_controls() {
		$this->start_controls_section(
			'section_filter_style',
			[
				'label'     => esc_html__( 'Filter', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'tab'       => Controls_Manager::TAB_STYLE,
				'condition' => [
					'filter_show'   => 'yes',
					'posts_source!' => self::FILTER_EXCLUDED_SOURCES,
				],
			]
		);

		$this->add_responsive_control(
			'filter_layout',
			[
				'label'                => esc_html__( 'Layout', 'sky-elementor-addons' ),
				'type'                 => Controls_Manager::SELECT,
				'default'              => 'wrap',
				'options'              => [
					'wrap'   => esc_html__( 'Wrap', 'sky-elementor-addons' ),
					'scroll' => esc_html__( 'Horizontal Scroll', 'sky-elementor-addons' ),
				],
				'selectors_dictionary' => [
					'wrap'   => 'flex-wrap: wrap; overflow-x: visible;',
					'scroll' => 'flex-wrap: nowrap; overflow-x: auto;',
				],
				'selectors'            => [
					'{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter' => '{{VALUE}}',
				],
			]
		);

		$this->add_responsive_control(
			'filter_alignment',
			[
				'label'                => esc_html__( 'Alignment', 'sky-elementor-addons' ),
				'type'                 => Controls_Manager::CHOOSE,
				'options'              => [
					'start'  => [
						'title' => esc_html__( 'Start', 'sky-elementor-addons' ),
						'icon'  => 'eicon-h-align-left',
					],
					'center' => [
						'title' => esc_html__( 'Center', 'sky-elementor-addons' ),
						'icon'  => 'eicon-h-align-center',
					],
					'end'    => [
						'title' => esc_html__( 'End', 'sky-elementor-addons' ),
						'icon'  => 'eicon-h-align-right',
					],
				],
				'selectors_dictionary' => [
					'start'  => 'flex-start',
					'center' => 'safe center',
					'end'    => 'flex-end',
				],
				'selectors'            => [
					'{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter' => 'justify-content: {{VALUE}};',
				],
			]
		);

		$this->add_responsive_control(
			'filter_gap',
			[
				'label'      => esc_html__( 'Gap', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em' ],
				'range'      => [
					'px' => [
						'min' => 0,
						'max' => 50,
					],
				],
				'selectors'  => [
					'{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter' => 'gap: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'filter_spacing',
			[
				'label'      => esc_html__( 'Spacing', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em' ],
				'range'      => [
					'px' => [
						'min' => 0,
						'max' => 100,
					],
				],
				'selectors'  => [
					'{{WRAPPER}} .sa-loop-grid-filter-wrap' => 'margin-bottom: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name'      => 'filter_typography',
				'selector'  => '{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item, {{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-toggle',
				'separator' => 'before',
			]
		);

		$this->add_responsive_control(
			'filter_item_padding',
			[
				'label'      => esc_html__( 'Padding', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item, {{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-toggle' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Border::get_type(),
			[
				'name'     => 'filter_item_border',
				'selector' => '{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item',
			]
		);

		$this->add_responsive_control(
			'filter_item_radius',
			[
				'label'      => esc_html__( 'Border Radius', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item, {{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-toggle' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->start_controls_tabs( 'filter_item_tabs' );

		$this->start_controls_tab(
			'filter_item_tab_normal',
			[ 'label' => esc_html__( 'Normal', 'sky-elementor-addons' ) ]
		);

		$this->add_control(
			'filter_item_color',
			[
				'label'     => esc_html__( 'Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item:not(.is-active)' => 'color: {{VALUE}};' ],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'filter_item_background',
				'types'    => [ 'classic', 'gradient' ],
				'exclude'  => [ 'image' ],
				'selector' => '{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item:not(.is-active)',
			]
		);

		$this->end_controls_tab();

		$this->start_controls_tab(
			'filter_item_tab_hover',
			[ 'label' => esc_html__( 'Hover', 'sky-elementor-addons' ) ]
		);

		$this->add_control(
			'filter_item_color_hover',
			[
				'label'     => esc_html__( 'Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item:hover' => 'color: {{VALUE}};' ],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'filter_item_background_hover',
				'types'    => [ 'classic', 'gradient' ],
				'exclude'  => [ 'image' ],
				'selector' => '{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item:hover',
			]
		);

		$this->add_control(
			'filter_item_border_color_hover',
			[
				'label'     => esc_html__( 'Border Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item:hover' => 'border-color: {{VALUE}};' ],
				'condition' => [ 'filter_item_border_border!' => '' ],
			]
		);

		$this->end_controls_tab();

		$this->start_controls_tab(
			'filter_item_tab_active',
			[ 'label' => esc_html__( 'Active', 'sky-elementor-addons' ) ]
		);

		$this->add_control(
			'filter_item_color_active',
			[
				'label'     => esc_html__( 'Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item.is-active' => 'color: {{VALUE}};' ],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'filter_item_background_active',
				'types'    => [ 'classic', 'gradient' ],
				'exclude'  => [ 'image' ],
				'selector' => '{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item.is-active',
			]
		);

		$this->add_control(
			'filter_item_border_color_active',
			[
				'label'     => esc_html__( 'Border Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [ '{{WRAPPER}} .sa-loop-grid-filter-wrap .sa-loop-grid-filter-item.is-active' => 'border-color: {{VALUE}};' ],
				'condition' => [ 'filter_item_border_border!' => '' ],
			]
		);

		$this->end_controls_tab();

		$this->end_controls_tabs();

		$this->end_controls_section();
	}

	public function query_posts( $posts_per_page ) {

		$default = $this->getGroupControlQueryArgs();
		$args    = [];
		if ( $posts_per_page ) {
			$args['posts_per_page'] = $posts_per_page;
			$args['paged']          = max( 1, get_query_var( 'paged' ), get_query_var( 'page' ) );
		}
		$args = array_merge( $default, $args );

		// Filter request: narrow the widget's own query to the clicked term.
		if ( $this->filter_term_id ) {
			$clause = [
				'taxonomy'         => $this->get_filter_taxonomy(),
				'field'            => 'term_id',
				'terms'            => [ $this->filter_term_id ],
				'include_children' => true,
			];

			// Nest the existing clauses: appending would rewrite their own relation (e.g. an OR group).
			$args['tax_query'] = empty( $args['tax_query'] ) // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
				? [ $clause ]
				: [
					'relation' => 'AND',
					$args['tax_query'],
					$clause,
				];
		}

		$this->_query = new \WP_Query( $args );
	}

	public function render_posts() {
		$template_id  = $this->get_current_template_id();
		$item_classes = $this->get_current_item_classes();

		if ( empty( $template_id ) || ! sky_addons_can_render_template( $template_id ) ) {
			++$this->counter;
			return;
		}

		echo '<div class="sa-loop-item' . esc_attr( $item_classes ) . '">';

		// Add error handling for template rendering
		// Elementor inlines a template's CSS on every call inside AJAX (alternate templates may not be on the
		// page yet). Keep it for the first item of each template only, or the response repeats it per item.
		$skip_css = $this->is_filter_request && isset( $this->printed_template_css[ $template_id ] );

		if ( $skip_css ) {
			add_filter( 'elementor/frontend/builder_content/before_print_css', '__return_false' );
		}

		$content = Sky_Addons_Plugin::elementor()->frontend->get_builder_content_for_display( $template_id, $this->is_filter_request );

		if ( $skip_css ) {
			remove_filter( 'elementor/frontend/builder_content/before_print_css', '__return_false' );
		}

		$this->printed_template_css[ $template_id ] = true;
		if ( empty( $content ) && Sky_Addons_Plugin::elementor()->editor->is_edit_mode() ) {
			echo '<div class="elementor-alert elementor-alert-warning">' .
				esc_html__( 'Template not found or empty.', 'sky-elementor-addons' ) .
				'</div>';
		} else {
			echo $content; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Elementor's own rendered template, escaped by each widget.
		}

		echo '</div>';
		++$this->counter;
	}

	protected function get_current_template_id() {
		$settings            = $this->get_cached_settings();
		$template_id         = $settings['template_id'];
		$alternate_templates = $this->get_alternate_templates_cache();

		if ( ! empty( $alternate_templates ) ) {
			foreach ( $alternate_templates as $alternate ) {
				if ( 'yes' === $alternate['show_once'] ) {
					if ( ( $alternate['repeat_template'] - 1 ) === $this->counter ) {
						return $alternate['template_id'];
					}
				} elseif ( 0 === ( ( $this->counter + 1 ) % $alternate['repeat_template'] ) ) {
					return $alternate['template_id'];
				}
			}
		}

		return $template_id;
	}

	protected function get_current_item_classes() {
		$classes             = '';
		$alternate_templates = $this->get_alternate_templates_cache();

		if ( ! empty( $alternate_templates ) ) {
			foreach ( $alternate_templates as $alternate ) {
				$is_alternate = false;

				if ( 'yes' === $alternate['show_once'] ) {
					if ( ( $alternate['repeat_template'] - 1 ) === $this->counter ) {
						$is_alternate = true;
					}
				} elseif ( 0 === ( ( $this->counter + 1 ) % $alternate['repeat_template'] ) ) {
					$is_alternate = true;
				}

				if ( $is_alternate ) {
					$classes .= ' elementor-repeater-item-' . $alternate['_id'];
					break;
				}
			}
		}

		return $classes;
	}

	public function render_items() {
		$settings = $this->get_settings_for_display();
		$this->query_posts( $settings['posts_per_page'] );
		$query         = $this->get_query();
		$this->counter = 0;

		if ( empty( $query->found_posts ) ) {
			if ( $this->is_filter_enabled() ) {
				// Filter on: a full-row message (the grid's only child) instead of the bare legacy text.
				$no_results = $this->get_cached_settings()['filter_no_results_text'] ?? '';
				echo '<div class="sa-loop-grid-empty">' . esc_html( '' !== (string) $no_results ? $no_results : __( 'No posts found.', 'sky-elementor-addons' ) ) . '</div>';
			} else {
				echo esc_html_x( 'posts not found', 'Frontend', 'sky-elementor-addons' );
			}
		} else {
			if ( $query->in_the_loop ) {
				$this->item_link = get_permalink();
				$this->item_id   = get_the_ID();
				$this->render_posts();
			} else {
				while ( $query->have_posts() ) {
					$query->the_post();
					$this->item_link = get_permalink();
					$this->item_id   = get_the_ID();
					$this->render_posts();
				}
			}
			wp_reset_postdata();
		}
	}

	/**
	 * Filter is switched on and the Source can be rebuilt in an AJAX request.
	 *
	 * @return bool
	 */
	public function is_filter_enabled() {
		$settings = $this->get_cached_settings();

		return 'yes' === ( $settings['filter_show'] ?? '' )
			&& ! in_array( $settings['posts_source'] ?? 'post', self::FILTER_EXCLUDED_SOURCES, true );
	}

	/**
	 * The filter taxonomy, only when it is public and registered for the Source post type.
	 *
	 * @return string Empty when not usable.
	 */
	protected function get_filter_taxonomy() {
		$settings = $this->get_cached_settings();
		$taxonomy = $settings['filter_taxonomy'] ?? '';

		if ( ! is_string( $taxonomy ) || '' === $taxonomy ) {
			return '';
		}

		$taxonomy_object = get_taxonomy( $taxonomy );

		if ( ! $taxonomy_object || ! $taxonomy_object->public || ! is_object_in_taxonomy( $this->getGroupControlQueryPostType(), $taxonomy ) ) {
			return '';
		}

		return $taxonomy;
	}

	/**
	 * Include / Exclude pickers save term_taxonomy_ids of any taxonomy. Keep the ones of the filter
	 * taxonomy, as term ids, in the picked order.
	 *
	 * @param mixed  $tt_ids   Saved control value.
	 * @param string $taxonomy Filter taxonomy.
	 *
	 * @return int[]
	 */
	private function map_filter_term_ids( $tt_ids, $taxonomy ) {
		$tt_ids = wp_parse_id_list( $tt_ids );

		if ( empty( $tt_ids ) ) {
			return [];
		}

		$terms = get_terms(
			[
				'taxonomy'               => $taxonomy,
				'term_taxonomy_id'       => $tt_ids,
				'hide_empty'             => false,
				'update_term_meta_cache' => false,
			]
		);

		if ( is_wp_error( $terms ) ) {
			return [];
		}

		$map = wp_list_pluck( $terms, 'term_id', 'term_taxonomy_id' );
		$ids = [];

		foreach ( $tt_ids as $tt_id ) {
			if ( isset( $map[ $tt_id ] ) ) {
				$ids[] = (int) $map[ $tt_id ];
			}
		}

		return $ids;
	}

	/**
	 * Terms shown as tabs. The AJAX request validates the clicked term against this same list.
	 *
	 * @return \WP_Term[]
	 */
	protected function get_filter_terms() {
		if ( null !== $this->filter_terms_cache ) {
			return $this->filter_terms_cache;
		}

		$this->filter_terms_cache = $this->query_filter_terms();

		return $this->filter_terms_cache;
	}

	/**
	 * @return \WP_Term[]
	 */
	private function query_filter_terms() {
		$taxonomy = $this->get_filter_taxonomy();

		if ( ! $taxonomy ) {
			return [];
		}

		$settings = $this->get_cached_settings();
		$orderby  = $settings['filter_orderby'] ?? 'name';
		$include  = $this->map_filter_term_ids( $settings['filter_include_terms'] ?? [], $taxonomy );
		$exclude  = $this->map_filter_term_ids( $settings['filter_exclude_terms'] ?? [], $taxonomy );

		$args = [
			'taxonomy'               => $taxonomy,
			'hide_empty'             => 'yes' === ( $settings['filter_hide_empty'] ?? '' ),
			'orderby'                => in_array( $orderby, [ 'name', 'slug', 'count', 'term_id', 'include' ], true ) ? $orderby : 'name',
			'order'                  => 'DESC' === ( $settings['filter_order'] ?? '' ) ? 'DESC' : 'ASC',
			'update_term_meta_cache' => false,
		];

		if ( is_taxonomy_hierarchical( $taxonomy ) ) {
			if ( 'yes' === ( $settings['filter_top_level'] ?? '' ) ) {
				$args['parent'] = 0;
			}

			// A parent tab shows its children's posts (include_children), so its count should too.
			if ( 'yes' === ( $settings['filter_show_count'] ?? '' ) ) {
				$args['pad_counts'] = true;
			}
		}

		if ( ! empty( $include ) ) {
			$include = array_values( array_diff( $include, $exclude ) );

			if ( empty( $include ) ) {
				return [];
			}

			$args['include'] = $include;
		} elseif ( ! empty( $exclude ) ) {
			$args['exclude'] = $exclude;
		}

		if ( 'include' === $args['orderby'] ) {
			if ( empty( $args['include'] ) ) {
				$args['orderby'] = 'name';
			} else {
				$args['order'] = 'ASC';
			}
		}

		$terms = get_terms( $args );

		return is_wp_error( $terms ) ? [] : $terms;
	}

	/**
	 * URL key for the deep link, or '' when it is off. A key WordPress already reads (cat, tag, page, a taxonomy or
	 * post type query var…) would change the main query, so it falls back to the default key.
	 *
	 * @return string
	 */
	protected function get_filter_url_key() {
		$settings = $this->get_cached_settings();

		if ( 'yes' !== ( $settings['filter_deep_link'] ?? '' ) ) {
			return '';
		}

		$key = $settings['filter_url_key'] ?? '';

		return $this->is_valid_filter_url_key( $key ) ? $key : self::FILTER_URL_KEY;
	}

	/**
	 * @param mixed $key Saved URL key.
	 *
	 * @return bool
	 */
	private function is_valid_filter_url_key( $key ) {
		global $wp;

		if ( ! is_string( $key ) || ! preg_match( '/^[a-z][a-z0-9_-]{0,31}$/', $key ) ) {
			return false;
		}

		return ! ( $wp instanceof \WP && in_array( $key, $wp->public_query_vars, true ) );
	}

	/**
	 * Tab active when no URL value picks one: Default Tab, else the first term when "All" is hidden, else All (0).
	 *
	 * @param \WP_Term[] $terms Shown terms.
	 *
	 * @return int
	 */
	protected function get_filter_default_term( $terms ) {
		$settings = $this->get_cached_settings();
		$ids      = array_map( 'intval', wp_list_pluck( $terms, 'term_id' ) );
		$default  = $this->map_filter_term_ids( $settings['filter_default_term'] ?? '', $this->get_filter_taxonomy() );

		if ( ! empty( $default ) && in_array( $default[0], $ids, true ) ) {
			return $default[0];
		}

		return ( 'yes' === ( $settings['filter_hide_all'] ?? '' ) && ! empty( $ids ) ) ? $ids[0] : 0;
	}

	/**
	 * Tab active on this page load: the URL value (deep link on, must be a shown tab), else the default tab.
	 * An empty URL value means "All" (it differs from "no value" once a Default Tab is set).
	 *
	 * @param \WP_Term[] $terms        Shown terms.
	 * @param int        $default_term Default tab.
	 *
	 * @return int
	 */
	protected function get_filter_initial_term( $terms, $default_term ) {
		$key = $this->get_filter_url_key();

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only view state; matched against the shown tabs.
		if ( ! $key || ! isset( $_GET[ $key ] ) || ! is_string( $_GET[ $key ] ) ) {
			return $default_term;
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Sanitized by sanitize_title() below.
		$raw = trim( wp_unslash( $_GET[ $key ] ) );

		if ( '' === $raw ) {
			return 'yes' === ( $this->get_cached_settings()['filter_hide_all'] ?? '' ) ? $default_term : 0;
		}

		$slug = sanitize_title( $raw );

		foreach ( $terms as $term ) {
			if ( $term->slug === $slug ) {
				return (int) $term->term_id;
			}
		}

		return $default_term;
	}

	/**
	 * Prints the tab bar and sets the term the first render is filtered by ($this->filter_term_id).
	 *
	 * Order of work: taxonomy check → editor alerts → terms + active tab → nav attributes → tabs → toggle.
	 */
	protected function render_filter() {
		$taxonomy = $this->get_filter_taxonomy();

		if ( ! $taxonomy ) {
			$this->render_filter_editor_alert( esc_html__( 'Filter: the selected taxonomy does not belong to the selected Source post type.', 'sky-elementor-addons' ) );
			return;
		}

		$settings = $this->get_cached_settings();

		if ( 'yes' === ( $settings['filter_deep_link'] ?? '' ) && ! $this->is_valid_filter_url_key( $settings['filter_url_key'] ?? '' ) ) {
			$this->render_filter_editor_alert( esc_html__( 'Filter: this URL Key is invalid or already used by WordPress, so "sa-filter" is used.', 'sky-elementor-addons' ) );
		}

		$terms        = array_values( $this->get_filter_terms() );
		$default_term = $this->get_filter_default_term( $terms );
		$active_term  = $this->get_filter_initial_term( $terms, $default_term );
		$show_count   = 'yes' === ( $settings['filter_show_count'] ?? '' );

		$this->filter_term_id = $active_term;

		// Desktop limit is applied here so desktop never flashes. Other devices: Elementor keeps their values in CSS
		// only (--sa-lgf-limit), so JS applies them. "All" and the active tab never collapse (same rule in JS).
		$desktop_limit = is_numeric( $settings['filter_visible_limit'] ?? '' ) ? max( 0, (int) $settings['filter_visible_limit'] ) : 0;
		$hidden_count  = 0;

		$this->add_render_attribute(
			'filter',
			[
				'class'         => 'sa-loop-grid-filter',
				'role'          => 'group',
				/* translators: %s: taxonomy singular name, e.g. Category */
				'aria-label'    => sprintf( esc_html__( 'Filter by %s', 'sky-elementor-addons' ), get_taxonomy( $taxonomy )->labels->singular_name ),
				'data-settings' => wp_json_encode( array_filter( [
					'ajaxUrl'     => admin_url( 'admin-ajax.php' ),
					'defaultTerm' => $default_term,
					'urlKey'      => $this->get_filter_url_key(),
				], function ( $value ) {
					return '' !== $value;
				} ) ),
			]
		);
		?>
		<div class="sa-loop-grid-filter-wrap">
			<div <?php echo $this->get_render_attribute_string( 'filter' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Elementor escapes each attribute. ?>>
				<?php
				if ( 'yes' !== ( $settings['filter_hide_all'] ?? '' ) ) {
					$all_text = ! empty( $settings['filter_all_text'] ) ? $settings['filter_all_text'] : __( 'All', 'sky-elementor-addons' );
					$this->render_filter_tab( 0, '', $all_text, 0 === $active_term, false );
				}

				foreach ( $terms as $index => $term ) {
					$is_active = (int) $term->term_id === $active_term;
					$collapsed = $desktop_limit && $index >= $desktop_limit && ! $is_active;
					$hidden_count += $collapsed ? 1 : 0;

					$this->render_filter_tab( $term->term_id, $term->slug, $term->name, $is_active, $collapsed, $show_count ? $term->count : null );
				}

				// Printed only when some device can collapse a tab (JS hides it while nothing is collapsed).
				if ( $this->filter_needs_toggle( $settings, count( $terms ) ) ) {
					$this->render_filter_toggle( $hidden_count );
				}
				?>
			</div>
		</div>
		<?php
	}

	/**
	 * True when at least one device limit is below the term count, so the toggle can ever show.
	 * Reads every filter_visible_limit* key, custom breakpoints included. Empty = inherits, 0 = show all.
	 * Unsaved device defaults are not in PHP settings (Elementor breakpoints mode), so they are added here —
	 * keep them in sync with the control's tablet_default / mobile_default.
	 *
	 * @param array $settings   Widget settings.
	 * @param int   $term_count Term tabs ("All" never collapses).
	 */
	private function filter_needs_toggle( $settings, $term_count ) {
		$settings += [
			'filter_visible_limit_tablet' => 6,
			'filter_visible_limit_mobile' => 4,
		];

		foreach ( $settings as $key => $value ) {
			if ( 0 === strpos( $key, 'filter_visible_limit' ) && is_numeric( $value ) && (int) $value > 0 && (int) $value < $term_count ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * One tab. data-term is what the AJAX request sends; data-slug is what the deep link puts in the URL.
	 *
	 * @param int      $term_id   0 = "All".
	 * @param string   $slug      Term slug ('' for "All").
	 * @param string   $label     Tab text.
	 * @param bool     $is_active Active tab.
	 * @param bool     $collapsed Hidden behind the "+ more" toggle on desktop.
	 * @param int|null $count     Post count, null to hide it.
	 */
	private function render_filter_tab( $term_id, $slug, $label, $is_active, $collapsed, $count = null ) {
		$class = 'sa-loop-grid-filter-item' . ( $is_active ? ' is-active' : '' ) . ( $collapsed ? ' sa-is-collapsed' : '' );
		?>
		<div class="<?php echo esc_attr( $class ); ?>" role="button" tabindex="0" data-term="<?php echo esc_attr( (int) $term_id ); ?>" data-slug="<?php echo esc_attr( $slug ); ?>" aria-pressed="<?php echo $is_active ? 'true' : 'false'; ?>">
			<?php echo esc_html( $label ); ?>
			<?php if ( null !== $count ) : ?>
				<span class="sa-loop-grid-filter-count"><?php echo esc_html( (int) $count ); ?></span>
			<?php endif; ?>
		</div>
		<?php
	}

	/**
	 * "+N more" / "Show less" toggle. data-more keeps the {count} placeholder so JS can rewrite it per device.
	 *
	 * @param int $hidden_count Tabs collapsed on desktop.
	 */
	private function render_filter_toggle( $hidden_count ) {
		$settings  = $this->get_cached_settings();
		$more_tpl  = ! empty( $settings['filter_more_text'] ) ? $settings['filter_more_text'] : __( '+{count} more', 'sky-elementor-addons' );
		$less_text = ! empty( $settings['filter_less_text'] ) ? $settings['filter_less_text'] : __( 'Show less', 'sky-elementor-addons' );
		$class     = 'sa-loop-grid-filter-toggle' . ( $hidden_count ? '' : ' sa-is-hidden' );
		?>
		<div class="<?php echo esc_attr( $class ); ?>" role="button" tabindex="0" aria-expanded="false" data-more="<?php echo esc_attr( $more_tpl ); ?>" data-less="<?php echo esc_attr( $less_text ); ?>"><?php echo esc_html( str_replace( '{count}', (string) $hidden_count, $more_tpl ) ); ?></div>
		<?php
	}

	/**
	 * Editor-only warning above the grid. Visitors never see it.
	 *
	 * @param string $message Escaped message.
	 */
	private function render_filter_editor_alert( $message ) {
		if ( Sky_Addons_Plugin::elementor()->editor->is_edit_mode() && function_exists( 'sky_addons_alert_notice' ) ) {
			sky_addons_alert_notice( $message );
		}
	}

	/**
	 * Items + pagination for one term, for the AJAX filter request.
	 *
	 * @param int $term_id 0 = All.
	 *
	 * @return array|false|null Array on success, false for a term the tabs do not offer, null when the filter is off.
	 */
	public function render_filtered( $term_id ) {
		$settings = $this->get_cached_settings();

		if ( empty( $settings['template_id'] ) || ! $this->is_filter_enabled() || ! $this->get_filter_taxonomy() ) {
			return null;
		}

		if ( $term_id && ! in_array( $term_id, array_map( 'intval', wp_list_pluck( $this->get_filter_terms(), 'term_id' ) ), true ) ) {
			return false;
		}

		$this->filter_term_id    = $term_id;
		$this->is_filter_request = true;

		ob_start();
		$this->render_items();
		$html = ob_get_clean();

		$pagination = '';

		if ( 'yes' === $settings['show_pagination'] && function_exists( 'sky_addons_post_pagination' ) ) {
			// Relative links: the request URL is admin-ajax.php, which must never end up in an href.
			$relative_link = function ( $result, $pagenum = 1 ) {
				return add_query_arg( 'paged', (int) $pagenum, '' );
			};

			add_filter( 'get_pagenum_link', $relative_link, 10, 2 );
			ob_start();
			sky_addons_post_pagination( $this->get_query(), $this->get_id() );
			$pagination = ob_get_clean();
			remove_filter( 'get_pagenum_link', $relative_link, 10 );
		}

		return [
			'html'       => $html,
			'pagination' => $pagination,
		];
	}

	public function render() {
		$settings = $this->get_settings_for_display();

		if ( ! empty( $settings['template_id'] ) ) :
			if ( $this->is_filter_enabled() ) {
				$this->render_filter();
			}
			$this->add_render_attribute( 'grid', 'class', 'sa-loop-grid' );
			$this->add_render_attribute( 'grid', 'style', '--grid-columns: ' . ( isset( $settings['columns'] ) && ! empty( $settings['columns'] ) ? $settings['columns'] : 3 ) );
			?>
		<div <?php $this->print_render_attribute_string( 'grid' ); ?>>
			<?php $this->render_items(); ?>
		</div>
			<?php
			if ( 'yes' === $settings['show_pagination'] && function_exists( 'sky_addons_post_pagination' ) ) {
				$wp_query = $this->get_query();
				sky_addons_post_pagination( $wp_query, $this->get_id() );
			}
		endif;
		if ( empty( $settings['template_id'] ) && Sky_Addons_Plugin::elementor()->editor->is_edit_mode() && function_exists( 'sky_addons_alert_notice' ) ) {
			sky_addons_alert_notice( esc_html_x( 'Please select a template to display the loop grid.', 'Frontend', 'sky-elementor-addons' ) );
		}
	}
}
