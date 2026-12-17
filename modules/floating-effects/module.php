<?php

namespace Sky_Addons\Modules\FloatingEffects;

use Elementor\Controls_Manager;
use Sky_Addons\Base\Module_Base;
use Elementor\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
		exit;
}

class Module extends Module_Base {


	public function __construct() {
			parent::__construct();
			$this->add_actions();
	}

	public function get_name() {
			return 'sky-floating-effects';
	}

	public function register_section( $element ) {
			$element->start_controls_section(
				'section_sky_addons_floating_ef_controls',
				[
					'tab'   => Controls_Manager::TAB_ADVANCED,
					'label' => esc_html__( 'Floating Effects', 'sky-elementor-addons' ) . sky_addons_get_icon(),
				]
			);
			$element->end_controls_section();
	}

	public function register_controls( $widget, $args ) {

			$widget->add_control(
				'sa_floating_ef_enable',
				[
					'label'              => esc_html__( 'Enable', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SWITCHER,
					'render_type'        => 'template',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_translate_toggle',
				[
					'label'              => esc_html__( 'Translate', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::POPOVER_TOGGLE,
					'condition'          => [
						'sa_floating_ef_enable' => 'yes',
					],
					'return_value'       => 'yes',
					'render_type'        => 'template',
					'frontend_available' => true,
				]
			);

			$widget->start_popover();
			$widget->add_control(
				'sa_floating_ef_translate_x',
				[
					'label'              => esc_html__( 'Translate X', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'default'            => [
						'sizes' => [
							'from' => 0,
							'to'   => 10,
						],
						'unit' => 'px',
					],
					'range'              => [
						'px' => [
							'min' => -100,
							'max' => 100,
						],
					],
					'labels'             => [
						esc_html__( 'From', 'sky-elementor-addons' ),
						esc_html__( 'To', 'sky-elementor-addons' ),
					],
					'scales'             => 1,
					'handles'            => 'range',
					'condition'          => [
						'sa_floating_ef_enable'           => 'yes',
						'sa_floating_ef_translate_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_translate_y',
				[
					'label'              => esc_html__( 'Translate Y', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'default'            => [
						'sizes' => [
							'from' => 0,
							'to'   => 10,
						],
						'unit' => 'px',
					],
					'range'              => [
						'px' => [
							'min' => -100,
							'max' => 100,
						],
					],
					'labels'             => [
						esc_html__( 'From', 'sky-elementor-addons' ),
						esc_html__( 'To', 'sky-elementor-addons' ),
					],
					'scales'             => 1,
					'handles'            => 'range',
					'condition'          => [
						'sa_floating_ef_enable'           => 'yes',
						'sa_floating_ef_translate_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_translate_duration',
				[
					'label'              => esc_html__( 'Duration', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'range'              => [
						'px' => [
							'min'  => 0,
							'max'  => 10000,
							'step' => 100,
						],
					],
					'default'            => [
						'unit' => 'px',
						'size' => 1000,
					],
					'condition'          => [
						'sa_floating_ef_enable'           => 'yes',
						'sa_floating_ef_translate_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_translate_delay',
				[
					'label'              => esc_html__( 'Delay', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'range'              => [
						'px' => [
							'min'  => 0,
							'max'  => 5000,
							'step' => 100,
						],
					],
					'condition'          => [
						'sa_floating_ef_enable'           => 'yes',
						'sa_floating_ef_translate_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->end_popover();

			$widget->add_control(
				'sa_floating_ef_rotate_toggle',
				[
					'label'              => esc_html__( 'Rotate', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::POPOVER_TOGGLE,
					'return_value'       => 'yes',
					'condition'          => [
						'sa_floating_ef_enable' => 'yes',
					],
					'render_type'        => 'template',
					'frontend_available' => true,
				]
			);

			$widget->start_popover();

			$widget->add_control(
				'sa_floating_ef_rotate_x',
				[
					'label'              => esc_html__( 'Rotate X', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					// Flat by default. All three rotate axes used to default to 0 -> 45, so
					// switching Rotate on for a small tilt animated a 45deg tumble on X, Y and Z
					// at once. Rotate Z keeps the 45deg default as the plain in-plane spin; X and
					// Y stay put until the user asks for them.
					'default'            => [
						'sizes' => [
							'from' => 0,
							'to'   => 0,
						],
						'unit' => 'deg',
					],
					'range'              => [
						'deg' => [
							'min' => -180,
							'max' => 180,
						],
					],
					'labels'             => [
						esc_html__( 'From', 'sky-elementor-addons' ),
						esc_html__( 'To', 'sky-elementor-addons' ),
					],
					'scales'             => 1,
					'handles'            => 'range',
					'condition'          => [
						'sa_floating_ef_enable'        => 'yes',
						'sa_floating_ef_rotate_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_rotate_y',
				[
					'label'              => esc_html__( 'Rotate Y', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					// Flat by default — see the note on Rotate X.
					'default'            => [
						'sizes' => [
							'from' => 0,
							'to'   => 0,
						],
						'unit' => 'deg',
					],
					'range'              => [
						'deg' => [
							'min' => -180,
							'max' => 180,
						],
					],
					'labels'             => [
						esc_html__( 'From', 'sky-elementor-addons' ),
						esc_html__( 'To', 'sky-elementor-addons' ),
					],
					'scales'             => 1,
					'handles'            => 'range',
					'condition'          => [
						'sa_floating_ef_enable'        => 'yes',
						'sa_floating_ef_rotate_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_rotate_z',
				[
					'label'              => esc_html__( 'Rotate Z', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'default'            => [
						'sizes' => [
							'from' => 0,
							'to'   => 45,
						],
						'unit' => 'deg',
					],
					'range'              => [
						'deg' => [
							'min' => -180,
							'max' => 180,
						],
					],
					'labels'             => [
						esc_html__( 'From', 'sky-elementor-addons' ),
						esc_html__( 'To', 'sky-elementor-addons' ),
					],
					'scales'             => 1,
					'handles'            => 'range',
					'condition'          => [
						'sa_floating_ef_enable'        => 'yes',
						'sa_floating_ef_rotate_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_rotate_duration',
				[
					'label'              => esc_html__( 'Duration', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'size_units'         => [ 'px' ],
					'range'              => [
						'px' => [
							'min'  => 0,
							'max'  => 50000,
							'step' => 100,
						],
					],
					'default'            => [
						'size' => 1500,
					],
					'condition'          => [
						'sa_floating_ef_enable'        => 'yes',
						'sa_floating_ef_rotate_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_rotate_delay',
				[
					'label'              => esc_html__( 'Delay', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'unit'               => 'px',
					'range'              => [
						'px' => [
							'min'  => 0,
							'max'  => 5000,
							'step' => 100,
						],
					],
					'condition'          => [
						'sa_floating_ef_enable'        => 'yes',
						'sa_floating_ef_rotate_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->end_popover();

			$widget->add_control(
				'sa_floating_ef_scale_toggle',
				[
					'label'              => esc_html__( 'Scale', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::POPOVER_TOGGLE,
					'return_value'       => 'yes',
					'render_type'        => 'template',
					'frontend_available' => true,
					'condition'          => [
						'sa_floating_ef_enable' => 'yes',
					],
				]
			);

			$widget->start_popover();

			$widget->add_control(
				'sa_floating_ef_scale_x',
				[
					'label'              => esc_html__( 'Scale X', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'default'            => [
						'sizes' => [
							'from' => 1,
							'to'   => 1.5,
						],
						'unit' => 'px',
					],
					'range'              => [
						'px' => [
							'min'  => 0,
							'max'  => 5,
							'step' => .1,
						],
					],
					'labels'             => [
						esc_html__( 'From', 'sky-elementor-addons' ),
						esc_html__( 'To', 'sky-elementor-addons' ),
					],
					'scales'             => 1,
					'handles'            => 'range',
					'condition'          => [
						'sa_floating_ef_enable'       => 'yes',
						'sa_floating_ef_scale_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_scale_y',
				[
					'label'              => esc_html__( 'Scale Y', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'default'            => [
						'sizes' => [
							'from' => 1,
							'to'   => 1.5,
						],
						'unit' => 'px',
					],
					'range'              => [
						'px' => [
							'min'  => 0,
							'max'  => 5,
							'step' => .1,
						],
					],
					'labels'             => [
						esc_html__( 'From', 'sky-elementor-addons' ),
						esc_html__( 'To', 'sky-elementor-addons' ),
					],
					'scales'             => 1,
					'handles'            => 'range',
					'condition'          => [
						'sa_floating_ef_enable'       => 'yes',
						'sa_floating_ef_scale_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_scale_duration',
				[
					'label'              => esc_html__( 'Duration', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'size_units'         => [ 'px' ],
					'range'              => [
						'px' => [
							'min'  => 0,
							'max'  => 10000,
							'step' => 100,
						],
					],
					'default'            => [
						'size' => 1000,
					],
					'condition'          => [
						'sa_floating_ef_enable'       => 'yes',
						'sa_floating_ef_scale_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_scale_delay',
				[
					'label'              => esc_html__( 'Delay', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'size_units'         => [ 'px' ],
					'range'              => [
						'px' => [
							'min'  => 0,
							'max'  => 5000,
							'step' => 100,
						],
					],
					'condition'          => [
						'sa_floating_ef_enable'       => 'yes',
						'sa_floating_ef_scale_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->end_popover();

			$widget->add_control(
				'sa_floating_ef_skew_toggle',
				[
					'label'              => esc_html__( 'Skew', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::POPOVER_TOGGLE,
					'return_value'       => 'yes',
					'render_type'        => 'template',
					'frontend_available' => true,
					'condition'          => [
						'sa_floating_ef_enable' => 'yes',
					],
				]
			);

			$widget->start_popover();

			$widget->add_control(
				'sa_floating_ef_skew_x',
				[
					'label'              => esc_html__( 'Skew X', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					// Skew is an angle. Both skew controls shipped Scale's default — 1 -> 1.5 on
					// a px unit — so enabling Skew moved the element 1deg to 1.5deg and read as a
					// dead control. 0 -> 10deg is a skew you can actually see; Skew Y stays flat
					// so only the axis asked for moves.
					'default'            => [
						'sizes' => [
							'from' => 0,
							'to'   => 10,
						],
						'unit' => 'deg',
					],
					'range'              => [
						'deg' => [
							'min' => -180,
							'max' => 180,
						],
					],
					'labels'             => [
						esc_html__( 'From', 'sky-elementor-addons' ),
						esc_html__( 'To', 'sky-elementor-addons' ),
					],
					'scales'             => 1,
					'handles'            => 'range',
					'condition'          => [
						'sa_floating_ef_enable'      => 'yes',
						'sa_floating_ef_skew_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_skew_y',
				[
					'label'              => esc_html__( 'Skew Y', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					// Flat by default — see the note on Skew X.
					'default'            => [
						'sizes' => [
							'from' => 0,
							'to'   => 0,
						],
						'unit' => 'deg',
					],
					'range'              => [
						'deg' => [
							'min' => -180,
							'max' => 180,
						],
					],
					'labels'             => [
						esc_html__( 'From', 'sky-elementor-addons' ),
						esc_html__( 'To', 'sky-elementor-addons' ),
					],
					'scales'             => 1,
					'handles'            => 'range',
					'condition'          => [
						'sa_floating_ef_enable'      => 'yes',
						'sa_floating_ef_skew_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_skew_duration',
				[
					'label'              => esc_html__( 'Duration', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'range'              => [
						'px' => [
							'min'  => 0,
							'max'  => 10000,
							'step' => 100,
						],
					],
					'default'            => [
						'unit' => 'px',
						'size' => 1000,
					],
					'condition'          => [
						'sa_floating_ef_enable'      => 'yes',
						'sa_floating_ef_skew_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->add_control(
				'sa_floating_ef_skew_delay',
				[
					'label'              => esc_html__( 'Delay', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SLIDER,
					'range'              => [
						'px' => [
							'min'  => 0,
							'max'  => 5000,
							'step' => 100,
						],
					],
					'condition'          => [
						'sa_floating_ef_enable'      => 'yes',
						'sa_floating_ef_skew_toggle' => 'yes',
					],
					'render_type'        => 'none',
					'frontend_available' => true,
				]
			);

			$widget->end_popover();

			$widget->add_control(
				'sa_floating_ef_easing',
				[
					'label'              => esc_html__( 'Easing', 'sky-elementor-addons' ),
					'type'               => Controls_Manager::SELECT,
					'default'            => '',
					'options'            => [
						''                => esc_html__( 'Default', 'sky-elementor-addons' ),
						'easeInQuart'     => esc_html__( 'easeInQuart', 'sky-elementor-addons' ),
						'easeInQuint'     => esc_html__( 'easeInQuint', 'sky-elementor-addons' ),
						'easeInSine'      => esc_html__( 'easeInSine', 'sky-elementor-addons' ),
						'easeInExpo'      => esc_html__( 'easeInExpo', 'sky-elementor-addons' ),
						'easeInCirc'      => esc_html__( 'easeInCirc', 'sky-elementor-addons' ),
						'easeInBack'      => esc_html__( 'easeInBack', 'sky-elementor-addons' ),
						'easeInBounce'    => esc_html__( 'easeInBounce', 'sky-elementor-addons' ),
						'easeOutQuart'    => esc_html__( 'easeOutQuart', 'sky-elementor-addons' ),
						'easeOutQuint'    => esc_html__( 'easeOutQuint', 'sky-elementor-addons' ),
						'easeOutSine'     => esc_html__( 'easeOutSine', 'sky-elementor-addons' ),
						'easeOutExpo'     => esc_html__( 'easeOutExpo', 'sky-elementor-addons' ),
						'easeOutCirc'     => esc_html__( 'easeOutCirc', 'sky-elementor-addons' ),
						'easeOutBack'     => esc_html__( 'easeOutBack', 'sky-elementor-addons' ),
						'easeOutBounce'   => esc_html__( 'easeOutBounce', 'sky-elementor-addons' ),
						'easeInOutQuart'  => esc_html__( 'easeInOutQuart', 'sky-elementor-addons' ),
						'easeInOutQuint'  => esc_html__( 'easeInOutQuint', 'sky-elementor-addons' ),
						'easeInOutSine'   => esc_html__( 'easeInOutSine', 'sky-elementor-addons' ),
						'easeInOutExpo'   => esc_html__( 'easeInOutExpo', 'sky-elementor-addons' ),
						'easeInOutCirc'   => esc_html__( 'easeInOutCirc', 'sky-elementor-addons' ),
						'easeInOutBack'   => esc_html__( 'easeInOutBack', 'sky-elementor-addons' ),
						'easeInOutBounce' => esc_html__( 'easeInOutBounce', 'sky-elementor-addons' ),
						'easeOutInQuart'  => esc_html__( 'easeOutInQuart', 'sky-elementor-addons' ),
						'easeOutInQuint'  => esc_html__( 'easeOutInQuint', 'sky-elementor-addons' ),
						'easeOutInSine'   => esc_html__( 'easeOutInSine', 'sky-elementor-addons' ),
						'easeOutInExpo'   => esc_html__( 'easeOutInExpo', 'sky-elementor-addons' ),
						'easeOutInCirc'   => esc_html__( 'easeOutInCirc', 'sky-elementor-addons' ),
						'easeOutInBack'   => esc_html__( 'easeOutInBack', 'sky-elementor-addons' ),
						'easeOutInBounce' => esc_html__( 'easeOutInBounce', 'sky-elementor-addons' ),
					],
					'render_type'        => 'none',
					'frontend_available' => true,
					'condition'          => [
						'sa_floating_ef_enable' => 'yes',
					],
				]
			);
	}

	public function widget_floating_ef_before_render( $widget ) {
			$settings = $widget->get_settings_for_display();
		if ( 'yes' === ( $settings['sa_floating_ef_enable'] ?? '' ) ) {
				wp_enqueue_script( 'sky-addons-anime' );
				wp_enqueue_script( 'sa-floating-effects' );
		}
	}

	protected function add_actions() {

			add_action( 'elementor/element/common/_section_style/after_section_end', [ $this,'register_section' ] );
			add_action( 'elementor/element/common/section_sky_addons_floating_ef_controls/before_section_end', [ $this, 'register_controls' ], 10, 2 );
			add_action( 'elementor/frontend/widget/before_render', [ $this, 'widget_floating_ef_before_render' ], 10, 1 );

		if ( class_exists( '\Sky_Addons\Includes\Atomic\Atomic_Extensions' ) ) {
			\Sky_Addons\Includes\Atomic\Atomic_Extensions::register( [ $this, 'atomic_port' ] );
		}
	}

	/**
	 * Floating Effects on Elementor V4 (atomic) widgets. New `sa_at_float_*` props only;
	 * the map feeds the existing handler its legacy `sa_floating_ef_*` settings shape.
	 * Spec: .ai/features/atomic-support/02-extensions-spec.md
	 */
	public function atomic_port() {
		$props = [
			'sa_at_float_enable' => [ 'type' => 'bool', 'default' => false, 'label' => esc_html__( 'Enable Floating Effects', 'sky-elementor-addons' ) ],
		];
		$map   = [
			'sa_floating_ef_enable' => [ 'yes', 'sa_at_float_enable' ],
		];

		// group => [ label, duration default, axes [ axis => [ from, to ] ] ]
		$groups = [
			'translate' => [ esc_html__( 'Translate', 'sky-elementor-addons' ), 1000, [ 'x' => [ 0, 10 ], 'y' => [ 0, 10 ] ] ],
			'rotate'    => [ esc_html__( 'Rotate', 'sky-elementor-addons' ), 1500, [ 'x' => [ 0, 0 ], 'y' => [ 0, 0 ], 'z' => [ 0, 45 ] ] ],
			'scale'     => [ esc_html__( 'Scale', 'sky-elementor-addons' ), 1000, [ 'x' => [ 1, 1.5 ], 'y' => [ 1, 1.5 ] ] ],
			'skew'      => [ esc_html__( 'Skew', 'sky-elementor-addons' ), 1000, [ 'x' => [ 0, 10 ], 'y' => [ 0, 0 ] ] ],
		];

		foreach ( $groups as $group => $def ) {
			list( $label, $duration, $axes ) = $def;

			$toggle           = 'sa_at_float_' . $group;
			$props[ $toggle ] = [ 'type' => 'bool', 'default' => false, 'label' => $label ];
			$map[ 'sa_floating_ef_' . $group . '_toggle' ] = [ 'yes', $toggle ];

			foreach ( $axes as $axis => $range ) {
				$from = $toggle . '_' . $axis . '_from';
				$to   = $toggle . '_' . $axis . '_to';
				/* translators: 1: effect (Translate, Rotate…), 2: axis letter */
				$props[ $from ] = [ 'type' => 'number', 'default' => $range[0], 'group' => $toggle, 'label' => sprintf( esc_html__( '%1$s %2$s From', 'sky-elementor-addons' ), $label, strtoupper( $axis ) ) ];
				/* translators: 1: effect (Translate, Rotate…), 2: axis letter */
				$props[ $to ] = [ 'type' => 'number', 'default' => $range[1], 'group' => $toggle, 'label' => sprintf( esc_html__( '%1$s %2$s To', 'sky-elementor-addons' ), $label, strtoupper( $axis ) ) ];
				$map[ 'sa_floating_ef_' . $group . '_' . $axis ] = [ 'range', [ $from, $to ] ];
			}

			$props[ $toggle . '_duration' ] = [ 'type' => 'number', 'default' => $duration, 'group' => $toggle, 'min' => 0, 'label' => esc_html__( 'Duration (ms)', 'sky-elementor-addons' ) ];
			$props[ $toggle . '_delay' ]    = [ 'type' => 'number', 'default' => null, 'group' => $toggle, 'min' => 0, 'label' => esc_html__( 'Delay (ms)', 'sky-elementor-addons' ) ];
			$map[ 'sa_floating_ef_' . $group . '_duration' ] = [ 'size', $toggle . '_duration' ];
			$map[ 'sa_floating_ef_' . $group . '_delay' ]    = [ 'size', $toggle . '_delay' ];
		}

		$easing = [ '' => esc_html__( 'Default', 'sky-elementor-addons' ) ];
		foreach ( [ 'In', 'Out', 'InOut', 'OutIn' ] as $dir ) {
			foreach ( [ 'Quart', 'Quint', 'Sine', 'Expo', 'Circ', 'Back', 'Bounce' ] as $curve ) {
				$easing[ 'ease' . $dir . $curve ] = 'ease' . $dir . $curve;
			}
		}

		$props['sa_at_float_easing'] = [ 'type' => 'select', 'default' => '', 'options' => $easing, 'label' => esc_html__( 'Easing', 'sky-elementor-addons' ) ];
		$map['sa_floating_ef_easing'] = [ 'raw', 'sa_at_float_easing' ];

		return [
			'id'      => 'floating-effects',
			'label'   => esc_html__( 'Sky Floating Effects', 'sky-elementor-addons' ),
			'targets' => [ 'widget' ],
			'enable'  => 'sa_at_float_enable',
			'props'   => $props,
			'map'     => $map,
			'scripts' => [ 'sky-addons-anime', 'sa-floating-effects' ],
		];
	}
}
