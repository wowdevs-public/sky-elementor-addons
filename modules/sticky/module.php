<?php

namespace Sky_Addons\Modules\Sticky;

use Elementor\Controls_Manager;
use Elementor\Group_Control_Background;
use Elementor\Group_Control_Border;
use Elementor\Group_Control_Box_Shadow;
use Sky_Addons\Base\Module_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Sticky extension.
 *
 * One "Sticky" section (Layout tab on Containers, Advanced tab on Widgets): Enable, Type,
 * then Settings | Style tabs. A lightweight engine fixes the element and drops a placeholder
 * in its slot (no jump), sticking it Top/Bottom until an optional "Stick Until" element
 * pushes it up. Smart header extras: hide on scroll down, styles after a scroll distance,
 * anchor-link offset and a CSS entrance animation. Stuck-state styling is pure CSS via the
 * `.sa-stuck` class.
 * No library. Frontend only (fixing would trap the editor).
 */
class Module extends Module_Base {

	public function __construct() {
		parent::__construct();
		$this->add_actions();
	}

	public function get_name() {
		return 'sky-sticky';
	}

	/* ── Section shells ─────────────────────────────────────────────────── */

	// Containers get it on the Layout tab, widgets on the Advanced tab.
	public function register_section( $element ) {
		$element->start_controls_section(
			'section_sky_addons_sticky_controls',
			[
				'tab'   => 'container' === $element->get_name() ? Controls_Manager::TAB_LAYOUT : Controls_Manager::TAB_ADVANCED,
				'label' => esc_html__( 'Sticky', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ) . sky_addons_get_icon(),
			]
		);
		$element->end_controls_section();
	}

	/* ── Settings controls (behaviour) ──────────────────────────────────── */

	public function register_controls( $widget, $args ) {

		$stick     = [ 'sa_sticky_enable' => 'yes' ];
		$stick_top = $stick + [ 'sa_sticky_stick_to' => 'top' ];

		$widget->add_control(
			'sa_sticky_enable',
			[
				'label'              => esc_html__( 'Enable', 'sky-elementor-addons' ),
				'type'               => Controls_Manager::SWITCHER,
				'render_type'        => 'template',
				'frontend_available' => true,
			]
		);

		// Settings | Style tabs (same layout as the Tooltip extension).
		$widget->start_controls_tabs( 'sa_sticky_tabs' );

		$widget->start_controls_tab(
			'sa_sticky_tab_settings',
			[
				'label'     => esc_html__( 'Settings', 'sky-elementor-addons' ),
				'condition' => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_editor_notice',
			[
				'type'            => Controls_Manager::RAW_HTML,
				'raw'             => esc_html__( 'Note: Runs on the frontend only (disabled in the editor so you can keep editing). If you use this, avoid Elementor Pro\'s own sticky on the same element to prevent conflicts.', 'sky-elementor-addons' ),
				'content_classes' => 'elementor-panel-alert elementor-panel-alert-info',
				'condition'       => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_heading_position',
			[
				'label'     => esc_html__( 'Position', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::HEADING,
				'separator' => 'before',
				'condition' => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_stick_to',
			[
				'label'              => esc_html__( 'Stick To', 'sky-elementor-addons' ),
				'type'               => Controls_Manager::CHOOSE,
				'default'            => 'top',
				'toggle'             => false,
				'options'            => [
					'top'    => [
						'title' => esc_html__( 'Top', 'sky-elementor-addons' ),
						'icon'  => 'eicon-v-align-top',
					],
					'bottom' => [
						'title' => esc_html__( 'Bottom', 'sky-elementor-addons' ),
						'icon'  => 'eicon-v-align-bottom',
					],
				],
				'render_type'        => 'none',
				'frontend_available' => true,
				'condition'          => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_offset',
			[
				'label'              => esc_html__( 'Offset', 'sky-elementor-addons' ),
				'type'               => Controls_Manager::SLIDER,
				'size_units'         => [ 'px' ],
				'range'              => [
					'px' => [
						'min'  => 0,
						'max'  => 300,
						'step' => 1,
					],
				],
				'default'            => [
					'unit' => 'px',
					'size' => 0,
				],
				'description'        => esc_html__( 'Gap from the edge of the viewport while stuck.', 'sky-elementor-addons' ),
				'render_type'        => 'none',
				'frontend_available' => true,
				'condition'          => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_until',
			[
				'label'              => esc_html__( 'Stick Until', 'sky-elementor-addons' ),
				'type'               => Controls_Manager::TEXT,
				'ai'                 => [ 'active' => false ],
				'default'            => '',
				'placeholder'        => 'footer',
				'description'        => esc_html__( 'ID of the element where it unsticks — just the ID, no # (e.g. footer). Leave empty to stick to the bottom of the page.', 'sky-elementor-addons' ),
				'render_type'        => 'none',
				'frontend_available' => true,
				'condition'          => $stick_top,
			]
		);

		$widget->add_control(
			'sa_sticky_zindex',
			[
				'label'              => esc_html__( 'Z-Index', 'sky-elementor-addons' ),
				'type'               => Controls_Manager::NUMBER,
				'default'            => 99,
				'description'        => esc_html__( 'Stacking order while stuck — raise it if the sticky element slips behind other elements.', 'sky-elementor-addons' ),
				'render_type'        => 'none',
				'frontend_available' => true,
				'condition'          => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_heading_effects',
			[
				'label'     => esc_html__( 'Scroll Effects', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::HEADING,
				'separator' => 'before',
				'condition' => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_style_after',
			[
				'label'              => esc_html__( 'Apply Styles After', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'               => Controls_Manager::SLIDER,
				'size_units'         => [ 'px' ],
				'range'              => [
					'px' => [
						'min'  => 0,
						'max'  => 1000,
						'step' => 10,
					],
				],
				'default'            => [
					'unit' => 'px',
					'size' => 0,
				],
				'description'        => esc_html__( 'How far to scroll past the stick point before the Style tab › Sticky styles apply. 0 = on the first scroll.', 'sky-elementor-addons' ),
				'render_type'        => 'none',
				'frontend_available' => true,
				'condition'          => $stick_top,
			]
		);

		$widget->add_control(
			'sa_sticky_scroll_up',
			[
				'label'              => esc_html__( 'Hide on Scroll Down', 'sky-elementor-addons' ),
				'type'               => Controls_Manager::SWITCHER,
				'default'            => 'no',
				'description'        => esc_html__( 'Slides away while scrolling down and comes back as soon as the visitor scrolls up.', 'sky-elementor-addons' ),
				'render_type'        => 'none',
				'frontend_available' => true,
				'condition'          => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_anim',
			[
				'label'              => esc_html__( 'Entrance Animation', 'sky-elementor-addons' ),
				'type'               => Controls_Manager::SELECT,
				'default'            => 'none',
				'options'            => [
					'none'  => esc_html__( 'None', 'sky-elementor-addons' ),
					'slide' => esc_html__( 'Slide In', 'sky-elementor-addons' ),
					'fade'  => esc_html__( 'Fade In', 'sky-elementor-addons' ),
				],
				'description'        => esc_html__( 'Plays each time the element becomes stuck.', 'sky-elementor-addons' ),
				'render_type'        => 'none',
				'condition'          => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_duration',
			[
				'label'              => esc_html__( 'Animation Duration', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'               => Controls_Manager::SLIDER,
				'size_units'         => [ 'ms' ],
				'range'              => [
					'ms' => [
						'min'  => 0,
						'max'  => 1500,
						'step' => 50,
					],
				],
				'default'            => [
					'unit' => 'ms',
					'size' => 400,
				],
				'description'        => esc_html__( 'Speed of the slide/fade and of the Sticky style changes.', 'sky-elementor-addons' ),
				'render_type'        => 'none',
				'frontend_available' => true,
				'selectors'          => [
					'{{WRAPPER}}' => '--sa-sticky-duration: {{SIZE}}ms;',
				],
				'condition'          => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_anchor_offset',
			[
				'label'              => esc_html__( 'Offset Anchor Links', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'               => Controls_Manager::SWITCHER,
				'default'            => '',
				'description'        => esc_html__( 'Stops in-page #links from landing behind this element. Turn on for headers, not sidebars.', 'sky-elementor-addons' ),
				'render_type'        => 'none',
				'frontend_available' => true,
				'condition'          => $stick_top,
			]
		);

		$widget->add_control(
			'sa_sticky_heading_devices',
			[
				'label'     => esc_html__( 'Devices', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::HEADING,
				'separator' => 'before',
				'condition' => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_disable_tablet',
			[
				'label'              => esc_html__( 'Disable on Tablet', 'sky-elementor-addons' ),
				'type'               => Controls_Manager::SWITCHER,
				'default'            => 'no',
				'render_type'        => 'none',
				'frontend_available' => true,
				'condition'          => $stick,
			]
		);

		$widget->add_control(
			'sa_sticky_disable_mobile',
			[
				'label'              => esc_html__( 'Disable on Mobile', 'sky-elementor-addons' ),
				'type'               => Controls_Manager::SWITCHER,
				'default'            => 'no',
				'render_type'        => 'none',
				'frontend_available' => true,
				'condition'          => $stick,
			]
		);

		$widget->end_controls_tab();

		$widget->start_controls_tab(
			'sa_sticky_tab_style',
			[
				'label'     => esc_html__( 'Style', 'sky-elementor-addons' ),
				'condition' => $stick,
			]
		);

		$this->register_style_controls( $widget, $stick );

		$widget->end_controls_tab();

		$widget->end_controls_tabs();
	}

	/* ── Style controls (active state, while stuck — pure CSS) ───────────── */

	private function register_style_controls( $widget, $condition ) {

		$widget->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'      => 'sa_sticky_active_bg',
				'types'     => [ 'classic', 'gradient' ],
				'selector'  => '{{WRAPPER}}.sa-stuck',
				'condition' => $condition,
			]
		);

		$widget->add_control(
			'sa_sticky_active_blur',
			[
				'label'       => esc_html__( 'Backdrop Blur', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'        => Controls_Manager::SLIDER,
				'size_units'  => [ 'px' ],
				'range'       => [
					'px' => [
						'min' => 0,
						'max' => 30,
					],
				],
				'description' => esc_html__( 'Frosted-glass look. Pair it with a semi-transparent background.', 'sky-elementor-addons' ),
				'selectors'   => [
					'{{WRAPPER}}.sa-stuck' => '-webkit-backdrop-filter: blur({{SIZE}}px); backdrop-filter: blur({{SIZE}}px);',
				],
				'condition'   => $condition,
			]
		);

		$widget->add_responsive_control(
			'sa_sticky_active_min_height',
			[
				'label'       => esc_html__( 'Min Height', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'        => Controls_Manager::SLIDER,
				'size_units'  => [ 'px', 'vh' ],
				'range'       => [
					'px' => [
						'min' => 0,
						'max' => 300,
					],
				],
				'separator'   => 'before',
				'description' => esc_html__( 'Shrink the header while stuck. It cannot get smaller than its content — lower Padding too.', 'sky-elementor-addons' ),
				'selectors'   => [
					'{{WRAPPER}}.sa-stuck' => '--min-height: {{SIZE}}{{UNIT}}; min-height: {{SIZE}}{{UNIT}};',
				],
				'condition'   => $condition,
			]
		);

		$widget->add_responsive_control(
			'sa_sticky_active_padding',
			[
				'label'      => esc_html__( 'Padding', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				// Containers take padding through Elementor's own variables (a boxed container
				// pads its .e-con-inner with them) — a plain `padding` would stack on top.
				'selectors'  => [
					'{{WRAPPER}}.e-con.sa-stuck'           => '--padding-top: {{TOP}}{{UNIT}}; --padding-right: {{RIGHT}}{{UNIT}}; --padding-bottom: {{BOTTOM}}{{UNIT}}; --padding-left: {{LEFT}}{{UNIT}};',
					'{{WRAPPER}}.elementor-widget.sa-stuck' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
				'condition'  => $condition,
			]
		);

		$widget->add_group_control(
			Group_Control_Border::get_type(),
			[
				'name'      => 'sa_sticky_active_border',
				'selector'  => '{{WRAPPER}}.sa-stuck',
				'condition' => $condition,
			]
		);

		$widget->add_responsive_control(
			'sa_sticky_active_radius',
			[
				'label'      => esc_html__( 'Border Radius', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', '%' ],
				'selectors'  => [
					'{{WRAPPER}}.sa-stuck' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
				'condition'  => $condition,
			]
		);

		$widget->add_group_control(
			Group_Control_Box_Shadow::get_type(),
			[
				'name'      => 'sa_sticky_active_shadow',
				'selector'  => '{{WRAPPER}}.sa-stuck',
				'condition' => $condition,
			]
		);
	}

	public function sticky_before_render( $element ) {
		if ( 'yes' !== $element->get_settings( 'sa_sticky_enable' ) ) {
			return;
		}

		wp_enqueue_script( 'sa-sticky' );

		// Entrance animation is pure CSS: these classes pick the keyframes, the script only
		// adds `sa-sticky-in` at the moment the element sticks.
		$anim = $element->get_settings( 'sa_sticky_anim' );
		if ( in_array( $anim, [ 'slide', 'fade' ], true ) ) {
			wp_enqueue_style( 'sa-sticky' );
			$element->add_render_attribute( '_wrapper', 'class', 'sa-sticky-anim-' . $anim );
			if ( 'bottom' === $element->get_settings( 'sa_sticky_stick_to' ) ) {
				$element->add_render_attribute( '_wrapper', 'class', 'sa-sticky-to-bottom' );
			}
		}
	}

	// A handle with no file: the few entrance rules print inline, only on pages that use one.
	public function register_entrance_style() {
		wp_register_style( 'sa-sticky', false, [], SKY_ADDONS_VERSION );
		wp_add_inline_style(
			'sa-sticky',
			'@keyframes sa-sticky-slide{from{transform:translateY(-150%)}}'
			. '@keyframes sa-sticky-slide-up{from{transform:translateY(150%)}}'
			. '@keyframes sa-sticky-fade{from{opacity:0}}'
			. '.sa-sticky-in.sa-sticky-anim-slide{animation:sa-sticky-slide var(--sa-sticky-duration,.4s) cubic-bezier(.4,0,.2,1)}'
			. '.sa-sticky-in.sa-sticky-anim-slide.sa-sticky-to-bottom{animation-name:sa-sticky-slide-up}'
			. '.sa-sticky-in.sa-sticky-anim-fade{animation:sa-sticky-fade var(--sa-sticky-duration,.4s) cubic-bezier(.4,0,.2,1)}'
			. '@media (prefers-reduced-motion:reduce){.sa-sticky-in{animation:none!important}}'
		);
	}

	protected function add_actions() {
		add_action( 'elementor/frontend/after_register_styles', [ $this, 'register_entrance_style' ] );

		// Containers — Sticky section on the Layout tab.
		add_action( 'elementor/element/container/section_layout/after_section_end', [ $this, 'register_section' ] );
		add_action( 'elementor/element/container/section_sky_addons_sticky_controls/before_section_end', [ $this, 'register_controls' ], 10, 2 );
		add_action( 'elementor/frontend/container/before_render', [ $this, 'sticky_before_render' ], 10, 1 );

		// All widgets — Sticky section on the Advanced tab.
		add_action( 'elementor/element/common/_section_style/after_section_end', [ $this, 'register_section' ] );
		add_action( 'elementor/element/common/section_sky_addons_sticky_controls/before_section_end', [ $this, 'register_controls' ], 10, 2 );
		add_action( 'elementor/frontend/widget/before_render', [ $this, 'sticky_before_render' ], 10, 1 );
	}
}
