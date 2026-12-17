<?php

namespace Sky_Addons\Modules\NavMenu\Widgets;

use Elementor\Controls_Manager;
use Elementor\Widget_Base;
use Elementor\Group_Control_Border;
use Elementor\Group_Control_Background;
use Elementor\Group_Control_Box_Shadow;
use Elementor\Group_Control_Text_Shadow;
use Elementor\Group_Control_Typography;
use Elementor\Utils;
use Elementor\Icons_Manager;
use Elementor\Repeater;
use Sky_Addons\Includes\Controls\SelectInput\Dynamic_Select;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Nav_Menu extends Widget_Base {

	public function get_name() {
		return 'sky-nav-menu';
	}

	public function get_title() {
		return esc_html__( 'Nav Menu', 'sky-elementor-addons' );
	}

	public function get_icon() {
		return 'sky-icon-nav-menu';
	}

	public function get_categories() {
		return [ 'sky-elementor-addons' ];
	}

	public function get_keywords() {
		return [ 'nav', 'menu', 'megamenu', 'bar', 'sky' ];
	}

	public function get_style_depends() {
		if ( sky_addons_editor_mode() ) {
			return [ 'sky-addons-styles', 'elementor-icons-fa-solid' ];
		}

		return [ 'sa-nav-menu', 'elementor-icons-fa-solid' ];
	}

	public function get_script_depends() {
		if ( sky_addons_editor_mode() ) {
			return [ 'sky-addons-scripts' ];
		}
		return [ 'sa-nav-menu' ];
	}

	public function has_widget_inner_wrapper(): bool {
		return ! \Elementor\Plugin::$instance->experiments->is_feature_active( 'e_optimized_markup' );
	}

	protected function register_controls() {

		$this->start_controls_section(
			'section_navmenu',
			[
				'label' => esc_html__( 'Layout', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'menu_type',
			[
				'label'   => esc_html__( 'Menu Type', 'sky-elementor-addons' ),
				'type'    => Controls_Manager::SELECT,
				'default' => 'dynamic',
				'options' => [
					'dynamic' => esc_html__( 'Dynamic Menu (WordPress)', 'sky-elementor-addons' ),
					'custom'  => esc_html__( 'Custom Menu', 'sky-elementor-addons' ),
				],
			]
		);

		$this->add_control(
			'select_menu',
			[
				'label'     => esc_html__( 'Select Menu', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SELECT,
				'options'   => $this->get_nav_menu_options(),
				'default'   => 0,
				'condition' => [ 'menu_type' => 'dynamic' ],
			]
		);

		$this->add_control(
			'sub_menu_speed',
			[
				'label'       => esc_html__( 'Sub Menu Open Speed', 'sky-elementor-addons' ),
				'description' => esc_html__( 'Speed of the sub menu animation.', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::SELECT,
				'options'     => [
					'slow'   => esc_html__( 'Slow', 'sky-elementor-addons' ),
					'medium' => esc_html__( 'Medium', 'sky-elementor-addons' ),
					'fast'   => esc_html__( 'Fast', 'sky-elementor-addons' ),
				],
				'default'     => 'medium',
			]
		);

		// Custom Menu Repeater
		$repeater = new Repeater();

		$repeater->add_control(
			'menu_title',
			[
				'label'       => __( 'Menu Title', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::TEXT,
				'dynamic'     => [ 'active' => true ],
				'label_block' => true,
				'placeholder' => __( 'Enter menu item title', 'sky-elementor-addons' ),
			]
		);

		$repeater->add_control(
			'menu_link',
			[
				'label'       => __( 'Link', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::URL,
				'dynamic'     => [ 'active' => true ],
				'default'     => [
					'url' => '#',
				],
				'label_block' => true,
				'placeholder' => __( 'Enter menu link URL', 'sky-elementor-addons' ),
			]
		);

		$repeater->add_control(
			'menu_icon',
			[
				'label'       => __( 'Icon', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::ICONS,
				'label_block' => true,
			]
		);

		$repeater->add_control(
			'menu_badge',
			[
				'label'       => __( 'Badge', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'        => Controls_Manager::TEXT,
				'dynamic'     => [ 'active' => true ],
				'label_block' => true,
				'placeholder' => __( 'New, Sale, -20%', 'sky-elementor-addons' ),
				'description' => __( 'Optional label shown next to the menu title.', 'sky-elementor-addons' ),
			]
		);

		$repeater->add_control(
			'menu_level',
			[
				'label'       => __( 'Menu Level', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::SELECT,
				'description' => __( 'Level 1 = Main menu, Level 2 = Dropdown, Level 3 = Sub-dropdown', 'sky-elementor-addons' ),
				'options'     => [
					'1' => __( 'Level 1 (Main Menu)', 'sky-elementor-addons' ),
					'2' => __( 'Level 2 (Dropdown)', 'sky-elementor-addons' ),
					'3' => __( 'Level 3 (Sub-dropdown)', 'sky-elementor-addons' ),
				],
				'default'     => '1',
			]
		);

		$repeater->add_control(
			'menu_dynamic_content',
			[
				'label'     => esc_html__( 'Dynamic Content?', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SWITCHER,
				'default'   => '',
				'label_on'  => esc_html__( 'Yes', 'sky-elementor-addons' ),
				'label_off' => esc_html__( 'No', 'sky-elementor-addons' ),
				'separator' => 'before',
			]
		);

		$repeater->add_control(
			'menu_template',
			[
				'label'       => __( 'Select Template', 'sky-elementor-addons' ),
				'placeholder' => __( 'Type and select template', 'sky-elementor-addons' ),
				'type'        => Dynamic_Select::TYPE,
				'label_block' => true,
				'description' => __( 'Select an Elementor template to display as the dropdown panel for this item. Replaces child items.', 'sky-elementor-addons' ),
				'query_args'  => [
					'query' => 'elementor_template',
				],
				'condition'   => [
					'menu_dynamic_content' => 'yes',
				],
			]
		);

		$repeater->add_control(
			'menu_panel_layout',
			[
				'label'       => __( 'Panel Layout', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'        => Controls_Manager::SELECT,
				'default'     => 'dropdown',
				'options'     => [
					'dropdown'  => __( 'Dropdown (under item)', 'sky-elementor-addons' ),
					'center'    => __( 'Centered under item', 'sky-elementor-addons' ),
					'full'      => __( 'Full Width (nav bar)', 'sky-elementor-addons' ),
					'container' => __( 'Header Container', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				],
				'description' => __( 'How the template panel is positioned. Full Width spans the nav itself; Header Container lines the panel up with the header\'s own container, like the logo and the menu row.', 'sky-elementor-addons' ),
				'condition'   => [
					'menu_dynamic_content' => 'yes',
				],
			]
		);

		$repeater->add_control(
			'menu_panel_width',
			[
				'label'       => __( 'Panel Width', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'        => Controls_Manager::SLIDER,
				// No `%`: the panel is absolutely positioned, so a percentage resolves
				// against the <li> it hangs from — a menu item is ~80px wide, which is
				// never what "100%" is meant to say here. `vw` gives the viewport-relative
				// sizing that people actually reach for.
				'size_units'  => [ 'px', 'vw' ],
				'range'       => [
					'px' => [
						'min' => 200,
						'max' => 1600,
					],
					'vw' => [
						'min' => 10,
						'max' => 100,
					],
				],
				'description' => __( 'Overrides the shared Panel Width in the Style tab. Leave empty to use it.', 'sky-elementor-addons' ),
				// `.sky-nav-menu` is in the selector purely for weight. The shared
				// mega_menu_width is `{{WRAPPER}} .sky-nav-menu .sky-nav-mega-menu-panel`
				// (0,3,0) and Elementor emits style-tab controls after repeater ones, so an
				// equal-weight per-item rule would lose the tie and never take effect.
				'selectors'   => [
					'{{WRAPPER}} .sky-nav-menu {{CURRENT_ITEM}} > .sky-nav-mega-menu-panel' => 'width: {{SIZE}}{{UNIT}};',
				],
				'condition'   => [
					'menu_dynamic_content' => 'yes',
					'menu_panel_layout!'   => [ 'full', 'container' ],
				],
			]
		);

		$this->add_control(
			'nav_menus',
			[
				'label'       => __( 'Menu Items', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::REPEATER,
				'fields'      => $repeater->get_controls(),
				'condition'   => [ 'menu_type' => 'custom' ],
				'separator'   => 'before',
				'description' => __( 'Set Level 1 for main items, Level 2 for dropdowns, Level 3 for sub-dropdowns.', 'sky-elementor-addons' ),
				'default'     => [
					[
						'menu_title' => __( 'Home', 'sky-elementor-addons' ),
						'menu_link'  => [ 'url' => '#' ],
						'menu_level' => '1',
					],
					[
						'menu_title' => __( 'About', 'sky-elementor-addons' ),
						'menu_link'  => [ 'url' => '#' ],
						'menu_level' => '1',
					],
					[
						'menu_title' => __( 'Services', 'sky-elementor-addons' ),
						'menu_link'  => [ 'url' => '#' ],
						'menu_level' => '1',
					],
					[
						'menu_title' => __( 'Web Design', 'sky-elementor-addons' ),
						'menu_link'  => [ 'url' => '#' ],
						'menu_level' => '2',
					],
					[
						'menu_title' => __( 'Web Development', 'sky-elementor-addons' ),
						'menu_link'  => [ 'url' => '#' ],
						'menu_level' => '2',
					],
					[
						'menu_title' => __( 'Contact', 'sky-elementor-addons' ),
						'menu_link'  => [ 'url' => '#' ],
						'menu_level' => '1',
					],
				],
				'title_field' => '<# var lp = ""; if ( menu_level == "2" ) lp = "\u2014 "; if ( menu_level == "3" ) lp = "\u2014\u2014 "; #>{{ lp }}{{{ elementor.helpers.renderIcon( this, menu_icon, {}, "i", "panel" ) || "" }}} {{ menu_title }}',
			]
		);

		$this->end_controls_section();

		$this->start_controls_section(
			'section_hamburger_settings',
			[
				'label' => esc_html__( 'Hamburger Menu', 'sky-elementor-addons' ),
				'tab'   => Controls_Manager::TAB_CONTENT,
			]
		);

		$this->add_control(
			'trigger_source',
			[
				'label'       => esc_html__( 'Trigger Source', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'        => Controls_Manager::SELECT,
				'default'     => 'button',
				'options'     => [
					'button' => esc_html__( 'Built-in Hamburger', 'sky-elementor-addons' ),
					'custom' => esc_html__( 'Custom Selector', 'sky-elementor-addons' ),
				],
				'description' => esc_html__( 'Choose what opens the menu panel. Custom Selector hides the built-in hamburger button.', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'trigger_selector',
			[
				'label'       => esc_html__( 'Custom Selector', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'        => Controls_Manager::TEXT,
				'label_block' => true,
				'placeholder' => '.my-button, #open-menu',
				'description' => esc_html__( 'Any element matching this CSS selector opens the menu panel on click.', 'sky-elementor-addons' ),
				'condition'   => [ 'trigger_source' => 'custom' ],
			]
		);

		$this->add_control(
			'hamburger_menu_logo',
			[
				'label'   => esc_html__( 'Menu Logo', 'sky-elementor-addons' ),
				'type'    => Controls_Manager::MEDIA,
				'dynamic' => [ 'active' => true ],
				'default' => [
					'url' => Utils::get_placeholder_image_src(),
				],
			]
		);

		$this->add_control(
			'hamburger_menu_logo_link',
			[
				'label'   => esc_html__( 'Logo link', 'sky-elementor-addons' ),
				'type'    => Controls_Manager::SELECT,
				'default' => 'home',
				'options' => [
					'home'   => esc_html__( 'Default (Home Page)', 'sky-elementor-addons' ),
					'custom' => esc_html__( 'Custom URL', 'sky-elementor-addons' ),
				],
			]
		);

		$this->add_control(
			'hamburger_custom_link',
			[
				'label'       => esc_html__( ' Custom Link', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::URL,
				'placeholder' => 'https://your-link.com',
				'condition'   => [
					'hamburger_menu_logo_link' => 'custom',
				],
				'show_label'  => false,
				'dynamic'     => [ 'active' => true ],
			]
		);

		$this->add_control(
			'hamburger_icon',
			[
				'label'       => __( 'Open Icon', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::ICONS,
				'label_block' => false,
				'skin'        => 'inline',
			]
		);
		/**
				$this->add_control(
				'hamburger_icon_close',
				[
				'label'                  => __( 'Close Icon', 'sky-elementor-addons' ),
				'type'                   => Controls_Manager::ICONS,
				'label_block'            => false,
				'default'                => [
				'value'   => 'fas fa-times',
				'library' => 'fa-solid',
				],
				'skin'                   => 'inline',
				]
				);
			 */

		$this->add_control(
			'hamburger_remove_parent_link',
			[
				'label'     => esc_html__( 'Remove Parent Link', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SWITCHER,
				'label_on'  => esc_html__( 'Yes', 'sky-elementor-addons' ),
				'label_off' => esc_html__( 'No', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'responsive_breakpoint',
			[
				'label'       => __( 'Responsive Breakpoint', 'sky-elementor-addons' ),
				'type'        => Controls_Manager::SELECT,
				'default'     => 'tablet',
				'options'     => [
					'desktop' => __( 'Desktop', 'sky-elementor-addons' ),
					'tablet'  => __( 'Tablet', 'sky-elementor-addons' ),
					'mobile'  => __( 'Mobile', 'sky-elementor-addons' ),
				],
				'description' => __( 'Below this breakpoint the horizontal menu collapses to the panel. Uses your Elementor breakpoint values.', 'sky-elementor-addons' ),
			]
		);

		$this->end_controls_section();

		$this->start_controls_section(
			'section_menu_style',
			[
				'label' => esc_html__( 'Nav Menu', 'sky-elementor-addons' ),
				'tab'   => Controls_Manager::TAB_STYLE,
			]
		);

		$this->add_responsive_control(
			'menu_alignment',
			[
				'label'                => esc_html__( 'Alignment', 'sky-elementor-addons' ),
				'type'                 => Controls_Manager::CHOOSE,
				'options'              => [
					'left'   => [
						'title' => esc_html__( 'Left', 'sky-elementor-addons' ),
						'icon'  => 'eicon-text-align-left',
					],
					'center' => [
						'title' => esc_html__( 'Center', 'sky-elementor-addons' ),
						'icon'  => 'eicon-text-align-center',
					],
					'right'  => [
						'title' => esc_html__( 'Right', 'sky-elementor-addons' ),
						'icon'  => 'eicon-text-align-right',
					],
				],
				'default'              => 'left',
				'selectors'            => [
					'{{WRAPPER}} .sky-nav-menu-wrapper' => '{{VALUE}};',
				],
				'selectors_dictionary' => [
					'left'   => 'justify-content: flex-start;',
					'center' => 'justify-content: center;',
					'right'  => 'justify-content: flex-end;',
				],
			]
		);

		$this->add_responsive_control(
			'menu_spacing',
			[
				'label'      => esc_html__( 'Spacing', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em', '%' ],
				'range'      => [
					'px' => [
						'min' => 0,
						'max' => 100,
					],
				],
				'selectors'  => [
					'{{WRAPPER}} .sky-nav-menu' => 'gap: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'menu_bg_color',
				'label'    => esc_html__( 'Background', 'sky-elementor-addons' ),
				'types'    => [ 'classic', 'gradient' ],
				'exclude'  => [ 'image' ],
				'selector' => '{{WRAPPER}} .sky-nav-menu-wrapper',
			]
		);

		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name'     => 'menu_typography',
				'label'    => esc_html__( 'Typography', 'sky-elementor-addons' ),
				'selector' => '{{WRAPPER}} .sky-nav-menu li > a',
			]
		);

		$this->add_responsive_control(
			'menu_padding',
			[
				'label'      => esc_html__( 'Padding', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sky-nav-menu li > a' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'menu_icon_spacing',
			[
				'label'     => esc_html__( 'Icon Spacing', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SLIDER,
				'range'     => [
					'px' => [
						'min' => 0,
						'max' => 50,
					],
				],
				'selectors' => [
					'{{WRAPPER}} .sky-nav-menu li > a .sa-menu-icon' => 'margin-right: {{SIZE}}{{UNIT}};',
				],
				'condition' => [ 'menu_type' => 'custom' ],
			]
		);

		$this->start_controls_tabs( 'menu_tabs' );

		$this->start_controls_tab(
			'menu_tab_normal',
			[
				'label' => esc_html__( 'Normal', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'menu_color',
			[
				'label'     => esc_html__( 'Text Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .sky-nav-menu li > a' => 'color: {{VALUE}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'menu_bg_color_normal',
				'label'    => esc_html__( 'Background', 'sky-elementor-addons' ),
				'types'    => [ 'classic', 'gradient' ],
				'exclude'  => [ 'image' ],
				'selector' => '{{WRAPPER}} .sky-nav-menu li > a',
			]
		);

		$this->add_group_control(
			Group_Control_Border::get_type(),
			[
				'name'     => 'menu_border_normal',
				'label'    => esc_html__( 'Border', 'sky-elementor-addons' ),
				'selector' => '{{WRAPPER}} .sky-nav-menu li > a',
			]
		);

		$this->add_control(
			'menu_border_radius_normal',
			[
				'label'      => esc_html__( 'Border Radius', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sky-nav-menu li > a' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->end_controls_tab();

		$this->start_controls_tab(
			'menu_tab_hover',
			[
				'label' => esc_html__( 'Hover', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'menu_color_hover',
			[
				'label'     => esc_html__( 'Text Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .sky-nav-menu li.menu-active>a' => 'color: {{VALUE}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'menu_bg_color_hover',
				'label'    => esc_html__( 'Background', 'sky-elementor-addons' ),
				'types'    => [ 'classic', 'gradient' ],
				'exclude'  => [ 'image' ],
				'selector' => '{{WRAPPER}} .sky-nav-menu li.menu-active>a',
			]
		);

		$this->add_control(
			'menu_border_color_hover',
			[
				'label'     => esc_html__( 'Border Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .sky-nav-menu li.menu-active>a' => 'border-color: {{VALUE}};',
				],
				'condition' => [
					'menu_border_normal_border!' => '',
				],
			]
		);

		$this->end_controls_tab();

		$this->start_controls_tab(
			'menu_tab_active',
			[
				'label' => esc_html__( 'Active', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'menu_color_active',
			[
				'label'     => esc_html__( 'Text Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .sky-nav-menu li.sky-active > a' => 'color: {{VALUE}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'menu_bg_color_active',
				'label'    => esc_html__( 'Background', 'sky-elementor-addons' ),
				'types'    => [ 'classic', 'gradient' ],
				'exclude'  => [ 'image' ],
				'selector' => '{{WRAPPER}} .sky-nav-menu li.sky-active > a',
			]
		);

		$this->add_control(
			'menu_border_color_active',
			[
				'label'     => esc_html__( 'Border Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .sky-nav-menu li.sky-active>a' => 'border-color: {{VALUE}};',
				],
				'condition' => [
					'menu_border_normal_border!' => '',
				],
			]
		);

		$this->end_controls_tab();
		$this->end_controls_tabs();

		$this->end_controls_section();

		$this->start_controls_section(
			'section_dropdown_style',
			[
				'label' => esc_html__( 'Dropdown', 'sky-elementor-addons' ),
				'tab'   => Controls_Manager::TAB_STYLE,
			]
		);

		$this->add_responsive_control(
			'dropdown_width',
			[
				'label'      => esc_html__( 'Width', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em', '%' ],
				'range'      => [
					'px' => [
						'min' => 100,
						'max' => 500,
					],
				],
				'selectors'  => [
					'{{WRAPPER}} .sky-nav-menu li ul.sub-menu>li' => 'width: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'dropdown_offset',
			[
				'label'       => esc_html__( 'Offset', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'        => Controls_Manager::SLIDER,
				'size_units'  => [ 'px' ],
				'range'       => [
					'px' => [
						'min' => 0,
						'max' => 60,
					],
				],
				'description' => esc_html__( 'Gap between the menu bar and the dropdown. The gap stays hoverable, so the dropdown does not close on the way to it.', 'sky-elementor-addons' ),
				// Only the custom property is set here; the LESS turns it into the panel's
				// margin and into the hover bridge that keeps the gap crossable.
				'selectors'   => [
					'{{WRAPPER}} .sky-nav-menu > li' => '--sa-dropdown-offset: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'dropdown_padding',
			[
				'label'      => esc_html__( 'Padding', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sky-nav-menu li ul.sub-menu' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'dropdown_bg_color',
				'label'    => esc_html__( 'Background', 'sky-elementor-addons' ),
				'types'    => [ 'classic', 'gradient' ],
				'exclude'  => [ 'image' ],
				'selector' => '{{WRAPPER}} .sky-nav-menu li ul.sub-menu',
			]
		);

		$this->add_group_control(
			Group_Control_Box_Shadow::get_type(),
			[
				'name'     => 'dropdown_box_shadow',
				'label'    => esc_html__( 'Box Shadow', 'sky-elementor-addons' ),
				'selector' => '{{WRAPPER}} .sky-nav-menu li ul.sub-menu',
			]
		);

		$this->add_control(
			'dropdown_border_radius',
			[
				'label'      => esc_html__( 'Border Radius', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sky-nav-menu .sky-nav-menu-dropdown-nav.sub-menu ' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->end_controls_section();

		$this->start_controls_section(
			'section_mega_menu_style',
			[
				'label'     => esc_html__( 'Mega Menu Panel', 'sky-elementor-addons' ),
				'tab'       => Controls_Manager::TAB_STYLE,
				'condition' => [ 'menu_type' => 'custom' ],
			]
		);

		$this->add_control(
			'mega_menu_note',
			[
				'type'            => Controls_Manager::RAW_HTML,
				'raw'             => esc_html__( 'Styles applied to items with "Dynamic Content?" enabled.', 'sky-elementor-addons' ),
				'content_classes' => 'elementor-panel-alert elementor-panel-alert-info',
			]
		);

		$this->add_responsive_control(
			'mega_menu_width',
			[
				'label'      => esc_html__( 'Panel Width', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em', 'vw', '%' ],
				'range'      => [
					'px' => [
						'min' => 200,
						'max' => 1600,
					],
					'vw' => [
						'min' => 10,
						'max' => 100,
					],
					'%'  => [
						'min' => 10,
						'max' => 100,
					],
				],
				'default'    => [
					'size' => 500,
					'unit' => 'px',
				],
				'selectors'  => [
					'{{WRAPPER}} .sky-nav-menu .sky-nav-mega-menu-panel' => 'width: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'mega_menu_offset',
			[
				'label'       => esc_html__( 'Offset', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'type'        => Controls_Manager::SLIDER,
				'size_units'  => [ 'px' ],
				'range'       => [
					'px' => [
						'min' => 0,
						'max' => 60,
					],
				],
				'description' => esc_html__( 'Gap between the menu bar and the panel. The gap stays hoverable, so the panel does not close on the way to it.', 'sky-elementor-addons' ),
				'selectors'   => [
					'{{WRAPPER}} .sky-nav-menu > li' => '--sa-mega-offset: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'mega_menu_padding',
			[
				'label'      => esc_html__( 'Padding', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sky-nav-menu .sky-mega-panel-inner' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'mega_menu_bg',
				'label'    => esc_html__( 'Background', 'sky-elementor-addons' ),
				'types'    => [ 'classic', 'gradient' ],
				'selector' => '{{WRAPPER}} .sky-nav-menu .sky-nav-mega-menu-panel',
			]
		);

		$this->add_group_control(
			Group_Control_Box_Shadow::get_type(),
			[
				'name'     => 'mega_menu_shadow',
				'label'    => esc_html__( 'Box Shadow', 'sky-elementor-addons' ),
				'selector' => '{{WRAPPER}} .sky-nav-menu .sky-nav-mega-menu-panel',
			]
		);

		$this->add_responsive_control(
			'mega_menu_border_radius',
			[
				'label'      => esc_html__( 'Border Radius', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sky-nav-menu .sky-nav-mega-menu-panel' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}}; overflow: hidden;',
				],
			]
		);

		$this->end_controls_section();

		$this->start_controls_section(
			'section_badge_style',
			[
				'label'     => esc_html__( 'Menu Badge', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'tab'       => Controls_Manager::TAB_STYLE,
				'condition' => [ 'menu_type' => 'custom' ],
			]
		);

		$this->add_group_control(
			Group_Control_Typography::get_type(),
			[
				'name'     => 'badge_typography',
				'label'    => esc_html__( 'Typography', 'sky-elementor-addons' ),
				'selector' => '{{WRAPPER}} .sa-menu-badge',
			]
		);

		$this->add_control(
			'badge_text_color',
			[
				'label'     => esc_html__( 'Text Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .sa-menu-badge' => 'color: {{VALUE}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'badge_bg',
				'label'    => esc_html__( 'Background', 'sky-elementor-addons' ),
				'types'    => [ 'classic', 'gradient' ],
				'exclude'  => [ 'image' ],
				'selector' => '{{WRAPPER}} .sa-menu-badge',
			]
		);

		$this->add_responsive_control(
			'badge_padding',
			[
				'label'      => esc_html__( 'Padding', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em' ],
				'selectors'  => [
					'{{WRAPPER}} .sa-menu-badge' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'badge_border_radius',
			[
				'label'      => esc_html__( 'Border Radius', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sa-menu-badge' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'badge_spacing',
			[
				'label'     => esc_html__( 'Spacing', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::SLIDER,
				'range'     => [
					'px' => [
						'min' => 0,
						'max' => 40,
					],
				],
				'selectors' => [
					'{{WRAPPER}} .sa-menu-badge' => 'margin-left: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->end_controls_section();

		$this->start_controls_section(
			'hamburger_btn_style',
			[
				'label' => esc_html__( 'Hamburger Button', 'sky-elementor-addons' ),
				'tab'   => Controls_Manager::TAB_STYLE,
			]
		);

		$this->add_control(
			'hamburger_notice',
			[
				'type'            => Controls_Manager::RAW_HTML,
				'raw'             => esc_html__( 'Notice: Please select tablet/mobile responsive mode to see the hamburger button preview.', 'sky-elementor-addons' ),
				'content_classes' => 'elementor-panel-alert elementor-panel-alert-info',
			]
		);

		$this->add_responsive_control(
			'hamburger_alignment',
			[
				'label'                => esc_html__( 'Alignment', 'sky-elementor-addons' ),
				'type'                 => Controls_Manager::CHOOSE,
				// 'devices'              => [ 'tablet', 'mobile' ],
				'options'              => [
					'left'   => [
						'title' => esc_html__( 'Left', 'sky-elementor-addons' ),
						'icon'  => 'eicon-h-align-left',
					],
					'center' => [
						'title' => esc_html__( 'Center', 'sky-elementor-addons' ),
						'icon'  => 'eicon-h-align-center',
					],
					'right'  => [
						'title' => esc_html__( 'Right', 'sky-elementor-addons' ),
						'icon'  => 'eicon-h-align-right',
					],
				],
				'tablet_default'       => 'right',
				'mobile_default'       => 'right',
				'selectors_dictionary' => [
					'left'   => 'justify-content: flex-start;',
					'center' => 'justify-content: center;',
					'right'  => 'justify-content: flex-end;',
				],
				'selectors'            => [
					'{{WRAPPER}} .sa-hb-wrapper' => '{{VALUE}};',
				],
			]
		);

		$this->add_responsive_control(
			'button_padding',
			[
				'label'      => esc_html__( 'Padding', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sa-hb-btn' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'button_font_size',
			[
				'label'      => esc_html__( 'Size', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em' ],
				'range'      => [
					'px' => [
						'min' => 10,
						'max' => 100,
					],
				],
				'selectors'  => [
					'{{WRAPPER}} .sa-hb-btn' => 'font-size: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Border::get_type(),
			[
				'name'     => 'button_border',
				'label'    => esc_html__( 'Border', 'sky-elementor-addons' ),
				'selector' => '{{WRAPPER}} .sa-hb-btn',
			]
		);

		$this->add_responsive_control(
			'button_border_radius',
			[
				'label'      => esc_html__( 'Border Radius', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sa-hb-btn' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}}; overflow: hidden;',
				],
			]
		);

		$this->start_controls_tabs( 'tabs_button_style' );

		$this->start_controls_tab(
			'tab_button_normal',
			[
				'label' => esc_html__( 'Normal', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'button_color',
			[
				'label'     => esc_html__( 'Text Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .sa-hb-btn, {{WRAPPER}} .sa-hb-btn:focus' => 'color: {{VALUE}}',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'button_background',
				'label'    => esc_html__( 'Background', 'sky-elementor-addons' ),
				'types'    => [ 'classic', 'gradient' ],
				'selector' => '{{WRAPPER}} .sa-hb-btn, {{WRAPPER}} .sa-hb-btn:focus',
			]
		);

		$this->add_group_control(
			Group_Control_Text_Shadow::get_type(),
			[
				'name'     => 'button_text_shadow',
				'label'    => esc_html__( 'Text Shadow', 'sky-elementor-addons' ),
				'selector' => '{{WRAPPER}} .sa-hb-btn',
			]
		);

		$this->add_group_control(
			Group_Control_Box_Shadow::get_type(),
			[
				'name'     => 'button_box_shadow',
				'label'    => esc_html__( 'Box Shadow', 'sky-elementor-addons' ),
				'selector' => '{{WRAPPER}} .sa-hb-btn',
			]
		);

		$this->end_controls_tab();

		$this->start_controls_tab(
			'tab_button_hover',
			[
				'label' => esc_html__( 'Hover', 'sky-elementor-addons' ),
			]
		);

		$this->add_control(
			'button_color_hover',
			[
				'label'     => esc_html__( 'Text Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .sa-hb-btn:hover' => 'color: {{VALUE}}',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'button_background_hover',
				'label'    => esc_html__( 'Background', 'sky-elementor-addons' ),
				'types'    => [ 'classic', 'gradient' ],
				'selector' => '{{WRAPPER}} .sa-hb-btn:hover',
			]
		);

		$this->add_control(
			'button_border_color_hover',
			[
				'label'     => esc_html__( 'Border Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .sa-hb-btn:hover' => 'border-color: {{VALUE}};',
				],
				'condition' => [
					'button_border_border!' => '',
				],
			]
		);

		$this->add_responsive_control(
			'button_border_radius_hover',
			[
				'label'      => esc_html__( 'Border Radius', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'{{WRAPPER}} .sa-hb-btn:hover' => 'border-radius: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}}; overflow: hidden;',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Text_Shadow::get_type(),
			[
				'name'     => 'button_text_shadow_hover',
				'label'    => esc_html__( 'Text Shadow', 'sky-elementor-addons' ),
				'selector' => '{{WRAPPER}} .sa-hb-btn:hover',
			]
		);

		$this->add_group_control(
			Group_Control_Box_Shadow::get_type(),
			[
				'name'     => 'button_box_shadow_hover',
				'label'    => esc_html__( 'Box Shadow', 'sky-elementor-addons' ),
				'selector' => '{{WRAPPER}} .sa-hb-btn:hover',
			]
		);

		$this->add_control(
			'button_hover_animation',
			[
				'label' => esc_html__( 'Animation', 'sky-elementor-addons' ),
				'type'  => Controls_Manager::HOVER_ANIMATION,
			]
		);

		$this->end_controls_tab();

		$this->end_controls_tabs();

		$this->end_controls_section();

		/**
		 * Off-Canvas Panel.
		 *
		 * Every selector here is anchored on the panel's own id instead of {{WRAPPER}}:
		 * the JS moves the panel out of the widget and into a portal on <body> (a fixed
		 * element is trapped by any ancestor with transform/filter, which a glass header
		 * has), so `.elementor-element-{id}` is no longer an ancestor of it. `{{ID}}` is
		 * substituted by Elementor for widget style controls, and the id travels with the
		 * panel into the portal.
		 */
		$this->start_controls_section(
			'offcanvas_panel_style',
			[
				'label' => esc_html__( 'Off-Canvas Panel', 'sky-elementor-addons' ) . sky_addons_label_badge( 'new', '4.5.0' ),
				'tab'   => Controls_Manager::TAB_STYLE,
			]
		);

		$this->add_control(
			'offcanvas_panel_notice',
			[
				'type'            => Controls_Manager::RAW_HTML,
				'raw'             => esc_html__( 'The panel sits off-screen until it is opened. Switch to tablet/mobile mode and open it with the hamburger button to preview these styles.', 'sky-elementor-addons' ),
				'content_classes' => 'elementor-panel-alert elementor-panel-alert-info',
			]
		);

		$this->add_responsive_control(
			'offcanvas_panel_width',
			[
				'label'      => esc_html__( 'Width', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', '%', 'vw' ],
				'range'      => [
					'px' => [ 'min' => 200, 'max' => 800 ],
					'%'  => [ 'min' => 20, 'max' => 100 ],
					'vw' => [ 'min' => 20, 'max' => 100 ],
				],
				'selectors'  => [
					'#sky-navmenu-{{ID}}-offcanvas' => 'max-width: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_responsive_control(
			'offcanvas_panel_padding',
			[
				'label'      => esc_html__( 'Padding', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'#sky-navmenu-{{ID}}-offcanvas' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->add_group_control(
			Group_Control_Background::get_type(),
			[
				'name'     => 'offcanvas_panel_background',
				'label'    => esc_html__( 'Background', 'sky-elementor-addons' ),
				'types'    => [ 'classic', 'gradient' ],
				'selector' => '#sky-navmenu-{{ID}}-offcanvas',
			]
		);

		$this->add_group_control(
			Group_Control_Box_Shadow::get_type(),
			[
				'name'     => 'offcanvas_panel_box_shadow',
				'selector' => '#sky-navmenu-{{ID}}-offcanvas',
			]
		);

		$this->add_control(
			'offcanvas_overlay_color',
			[
				// The overlay is a full-viewport click target that closes the panel; it stays
				// transparent until a colour is set here, so nothing dims unless asked for.
				'label'     => esc_html__( 'Overlay Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					// The overlay is the panel's next sibling, not a descendant.
					'#sky-navmenu-{{ID}}-offcanvas + .sky-offcanvas-overlay' => 'background-color: {{VALUE}};',
				],
			]
		);

		$this->add_control(
			'offcanvas_header_heading',
			[
				'label'     => esc_html__( 'Header', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::HEADING,
				'separator' => 'before',
			]
		);

		$this->add_control(
			'offcanvas_header_background',
			[
				// Shorthand, not background-color: the stylesheet default is a gradient, and a
				// colour alone would paint underneath it and never show.
				'label'     => esc_html__( 'Background', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'#sky-navmenu-{{ID}}-offcanvas .sky-offcanvas-header' => 'background: {{VALUE}};',
				],
			]
		);

		$this->add_responsive_control(
			'offcanvas_header_padding',
			[
				'label'      => esc_html__( 'Padding', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::DIMENSIONS,
				'size_units' => [ 'px', 'em', '%' ],
				'selectors'  => [
					'#sky-navmenu-{{ID}}-offcanvas .sky-offcanvas-header' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}};',
				],
			]
		);

		$this->add_control(
			'offcanvas_header_divider_color',
			[
				'label'     => esc_html__( 'Divider Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'#sky-navmenu-{{ID}}-offcanvas .sky-offcanvas-header' => 'border-bottom-color: {{VALUE}};',
				],
			]
		);

		$this->add_responsive_control(
			'offcanvas_logo_width',
			[
				'label'      => esc_html__( 'Logo Width', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', '%' ],
				'range'      => [ 'px' => [ 'min' => 20, 'max' => 300 ] ],
				'condition'  => [ 'hamburger_menu_logo[url]!' => '' ],
				'selectors'  => [
					'#sky-navmenu-{{ID}}-offcanvas .sky-logo-link img' => 'width: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->add_control(
			'offcanvas_close_heading',
			[
				'label'     => esc_html__( 'Close Button', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::HEADING,
				'separator' => 'before',
			]
		);

		$this->add_responsive_control(
			'offcanvas_close_size',
			[
				'label'      => esc_html__( 'Icon Size', 'sky-elementor-addons' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px', 'em' ],
				'range'      => [ 'px' => [ 'min' => 8, 'max' => 60 ] ],
				'selectors'  => [
					'#sky-navmenu-{{ID}}-offcanvas .sa-hb-btn-close svg' => 'width: {{SIZE}}{{UNIT}}; height: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->start_controls_tabs( 'offcanvas_close_tabs' );

		$this->start_controls_tab(
			'offcanvas_close_normal',
			[ 'label' => esc_html__( 'Normal', 'sky-elementor-addons' ) ]
		);

		$this->add_control(
			'offcanvas_close_color',
			[
				// The icon is an inline SVG filled with currentColor, so `color` paints it.
				'label'     => esc_html__( 'Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'#sky-navmenu-{{ID}}-offcanvas .sa-hb-btn-close' => 'color: {{VALUE}};',
				],
			]
		);

		$this->end_controls_tab();

		$this->start_controls_tab(
			'offcanvas_close_hover',
			[ 'label' => esc_html__( 'Hover', 'sky-elementor-addons' ) ]
		);

		$this->add_control(
			'offcanvas_close_color_hover',
			[
				'label'     => esc_html__( 'Color', 'sky-elementor-addons' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'#sky-navmenu-{{ID}}-offcanvas .sa-hb-btn-close:hover' => 'color: {{VALUE}};',
				],
			]
		);

		$this->end_controls_tab();

		$this->end_controls_tabs();

		$this->end_controls_section();
	}

	/**
	 * WordPress menus for the Select Menu control, keyed by term ID.
	 *
	 * @return array
	 */
	protected function get_nav_menu_options() {
		$options = [ '0' => esc_html__( 'Select Menu', 'sky-elementor-addons' ) ];

		foreach ( wp_get_nav_menus() as $menu ) {
			$options[ $menu->term_id ] = $menu->name;
		}

		return $options;
	}

	/**
	 * Check if an item has children at the next level.
	 *
	 * @param array $items         Menu items array
	 * @param int   $current_index Current item index
	 * @param int   $current_level Current item level
	 * @return bool
	 */
	protected function nav_has_children( $items, $current_index, $current_level ) {
		$count = count( $items );

		for ( $i = $current_index + 1; $i < $count; $i++ ) {
			$next_level = isset( $items[ $i ]['menu_level'] ) ? (int) $items[ $i ]['menu_level'] : 1;

			if ( $next_level === $current_level + 1 ) {
				return true;
			}

			if ( $next_level <= $current_level ) {
				break;
			}
		}

		return false;
	}

	/**
	 * Render the icon span for a single menu item.
	 *
	 * @param array $item Repeater item data
	 * @return string HTML or empty string
	 */
	protected function render_item_icon( $item ) {
		if ( empty( $item['menu_icon']['value'] ) ) {
			return '';
		}

		ob_start();
		Icons_Manager::render_icon( $item['menu_icon'], [ 'aria-hidden' => 'true' ] );
		$icon_html = ob_get_clean();

		return '<span class="sa-menu-icon">' . $icon_html . '</span>';
	}

	/**
	 * Render the <a> tag for a single menu item (icon + title).
	 *
	 * @param array $item     Repeater item data
	 * @return string HTML
	 */
	protected function render_item_link( $item ) {
		$link   = isset( $item['menu_link'] ) && is_array( $item['menu_link'] ) ? $item['menu_link'] : [];
		$href   = ! empty( $link['url'] ) ? $link['url'] : '#';
		$target = ! empty( $link['is_external'] ) ? ' target="_blank"' : '';
		$rel    = '';

		if ( ! empty( $link['is_external'] ) || ! empty( $link['nofollow'] ) ) {
			$rel_parts = [];
			if ( ! empty( $link['nofollow'] ) ) {
				$rel_parts[] = 'nofollow';
			}
			if ( ! empty( $link['is_external'] ) ) {
				$rel_parts[] = 'noopener';
				$rel_parts[] = 'noreferrer';
			}
			$rel = ' rel="' . esc_attr( implode( ' ', array_unique( $rel_parts ) ) ) . '"';
		}

		$html  = '<a href="' . esc_url( $href ) . '"' . $target . $rel . '>';
		$html .= $this->render_item_icon( $item );
		$html .= wp_kses_post( $item['menu_title'] );
		if ( ! empty( $item['menu_badge'] ) ) {
			$html .= '<span class="sa-menu-badge">' . esc_html( $item['menu_badge'] ) . '</span>';
		}
		$html .= '</a>';

		return $html;
	}

	/**
	 * Render the template-based mega-menu dropdown panel.
	 *
	 * @param int $template_id Elementor template post ID
	 * @return string HTML or empty string
	 */
	protected function render_template_dropdown( $template_id ) {
		if ( ! sky_addons_can_render_template( $template_id ) ) {
			return '';
		}

		$content = sky_addons_elementor()->frontend->get_builder_content_for_display( $template_id );

		if ( ! empty( $content ) ) {
			return '<div class="sky-nav-mega-menu-panel sky-nav-menu-dropdown-nav sub-menu" hidden>' .
					'<div class="sky-mega-panel-inner">' . $content . '</div>' .
					'</div>';
		}

		// Editor-only notice when template is missing/empty
		if ( \Elementor\Plugin::$instance->editor->is_edit_mode() ) {
			return '<div class="sky-nav-mega-menu-panel sky-nav-menu-dropdown-nav sub-menu" hidden>' .
					'<div class="sky-mega-panel-inner"><div class="elementor-alert elementor-alert-warning">' .
					esc_html__( 'Template not found or empty.', 'sky-elementor-addons' ) .
					'</div></div>' .
					'</div>';
		}

		return '';
	}

	/**
	 * Render standard child-items dropdown for an item.
	 *
	 * @param array $items         Full repeater items array
	 * @param int   $current_level The parent item's level
	 * @param int   $start_index   Index to start scanning from
	 * @return string HTML
	 */
	protected function render_children_dropdown( $items, $current_level, $start_index ) {
		// `hidden` is the anti-flash guard — see render_offcanvas_shell(). A dropdown is
		// hidden only by `display:none` in nav-menu.css, which lands in the footer under
		// per-widget asset loading, so until it arrives the submenu paints as a plain
		// list under the menu bar. The JS drops the attribute when the dropdown opens.
		return '<ul class="sky-nav-menu-dropdown-nav" hidden>' .
				$this->render_custom_nav_items( $items, $current_level + 1, $start_index ) .
				'</ul>';
	}

	/**
	 * Render custom menu items recursively based on levels.
	 * Flat repeater array — children detected by menu_level look-ahead.
	 *
	 * @param array $items         Menu items (repeater)
	 * @param int   $current_level Level to render (default 1)
	 * @param int   $start_index   Starting index in the array
	 * @return string HTML output
	 */
	protected function render_custom_nav_items( $items, $current_level = 1, $start_index = 0 ) {
		$output = '';
		$count  = count( $items );

		for ( $i = $start_index; $i < $count; $i++ ) {
			$item       = $items[ $i ];
			$item_level = isset( $item['menu_level'] ) ? (int) $item['menu_level'] : 1;

			// Moved back to a higher level — stop processing this branch
			if ( $item_level < $current_level ) {
				break;
			}

			// Deeper level — will be handled when this method recurses
			if ( $item_level > $current_level ) {
				continue;
			}

			$has_children = $this->nav_has_children( $items, $i, $item_level );
			$template_id  = ( 'yes' === ( $item['menu_dynamic_content'] ?? '' ) && ! empty( $item['menu_template'] ) ) ? (int) $item['menu_template'] : 0;
			$has_template = $template_id > 0;

			// Build <li> classes
			$li_classes = 'menu-item';
			if ( $has_children || $has_template ) {
				$li_classes .= ' menu-item-has-children sky-nav-menu-parent';
			}
			if ( $has_template ) {
				$layout      = ! empty( $item['menu_panel_layout'] ) ? $item['menu_panel_layout'] : 'dropdown';
				$li_classes .= ' sky-nav-mega-menu sky-mega-' . sanitize_html_class( $layout );

				// {{CURRENT_ITEM}} in the per-item Panel Width selector resolves to this class.
				if ( ! empty( $item['_id'] ) ) {
					$li_classes .= ' elementor-repeater-item-' . sanitize_html_class( $item['_id'] );
				}
			}

			$output .= '<li class="' . esc_attr( $li_classes ) . '">';
			$output .= $this->render_item_link( $item );

			// Dropdown: template wins over child items
			if ( $has_template ) {
				$output .= $this->render_template_dropdown( $template_id );
			} elseif ( $has_children ) {
				$output .= $this->render_children_dropdown( $items, $item_level, $i + 1 );
			}

			$output .= '</li>';
		}

		return $output;
	}

	/**
	 * Render the custom (repeater-based) horizontal nav.
	 */
	protected function custom_nav_menu() {
		$settings = $this->get_settings_for_display();

		if ( empty( $settings['nav_menus'] ) ) {
			if ( sky_addons_editor_mode() ) {
				sky_addons_alert_notice( __( 'Please add at least one menu item!', 'sky-elementor-addons' ) );
			}
			return;
		}
		?>
		<ul class="sky-nav-menu" data-menu-style="horizontal">
			<?php echo $this->render_custom_nav_items( $settings['nav_menus'] ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
		</ul>
		<?php
	}

	/**
	 * Render the dynamic (WordPress) horizontal nav.
	 *
	 * @param array $settings Widget settings
	 */
	protected function render_dynamic_nav_menu( $settings ) {
		if ( empty( $settings['select_menu'] ) ) {
			if ( sky_addons_editor_mode() ) {
				sky_addons_alert_notice( __( 'Please select a Menu!', 'sky-elementor-addons' ) );
			}
			return;
		}

		$nav_menu = wp_get_nav_menu_object( $settings['select_menu'] );
		if ( ! $nav_menu ) {
			return;
		}

		$nav_args = [
			'fallback_cb'    => false,
			'container'      => false,
			'menu_class'     => 'sky-nav-menu',
			'items_wrap'     => '<ul class="%2$s" data-menu-style="horizontal">%3$s</ul>',
			'theme_location' => 'default_navmenu',
			'menu'           => $nav_menu,
			'echo'           => true,
			'depth'          => 0,
			'walker'         => new \Sky_Addons\Modules\NavMenu\Nav_Menu_Walker(),
		];

		wp_nav_menu( apply_filters( 'widget_nav_menu_args', $nav_args, $nav_menu, $settings ) );
	}

	/**
	 * Render the hamburger toggle button.
	 *
	 * @param array  $settings Widget settings
	 * @param string $id       Widget element ID
	 */
	protected function render_hamburger_button( $settings, $id ) {
		$this->add_render_attribute( 'btn_attr', 'class', 'sa-hb-btn' );
		$this->add_render_attribute( 'btn_attr', 'class', 'elementor-animation-' . $settings['button_hover_animation'] );
		$this->add_render_attribute( 'btn_attr', 'data-modal-id', esc_attr( $id ) . '-offcanvas' );
		// Both icon branches render a bare <svg>, so the button has no text node to name
		// it — screen readers announced it as "button". aria-label is the name;
		// aria-controls/aria-expanded describe the panel it opens (the JS flips
		// aria-expanded on open/close).
		$this->add_render_attribute( 'btn_attr', 'aria-label', esc_attr__( 'Open menu', 'sky-elementor-addons' ) );
		$this->add_render_attribute( 'btn_attr', 'aria-controls', esc_attr( $id ) . '-offcanvas' );
		$this->add_render_attribute( 'btn_attr', 'aria-expanded', 'false' );
		?>
		<div class="sa-hb-wrapper">
			<button <?php $this->print_render_attribute_string( 'btn_attr' ); ?>
				data-toggle="offcanvas">
			<?php
			if ( isset( $settings['hamburger_icon'] ) && ! empty( $settings['hamburger_icon']['value'] ) ) :
				Icons_Manager::render_icon(
					$settings['hamburger_icon'],
					[
						'aria-hidden' => 'true',
						'class'       => 'sa-icon-wrap',
					]
				);
			else :
				$this->render_default_hamburger_icon();
			endif;
			?>
			</button>
		</div>
		<?php
	}

	/**
	 * Render the shared offcanvas panel shell (logo + close button + body).
	 * The $body_callback receives $id and must echo/return the inner menu markup.
	 *
	 * @param string   $id            Widget element ID
	 * @param callable $body_callback Callable that outputs the menu body HTML
	 */
	protected function render_offcanvas_shell( $id, callable $body_callback ) {
		$settings  = $this->get_settings_for_display();
		$logo_url = $settings['hamburger_menu_logo']['url'] ?? '';
		// A MEDIA control defaults to Elementor's placeholder image, so the URL is never empty
		// and the panel rendered placeholder.png for everyone who left Menu Logo untouched.
		// Treat the untouched default as "no logo" — the guard below then skips the <img>.
		if ( Utils::get_placeholder_image_src() === $logo_url ) {
			$logo_url = '';
		}
		// Intrinsic size from the attachment, so the <img> is not "unsized" (PageSpeed / CLS).
		// The CSS width + height:auto still decide the painted size.
		$logo_size = [];
		if ( ! empty( $logo_url ) && ! empty( $settings['hamburger_menu_logo']['id'] ) ) {
			$logo_src = wp_get_attachment_image_src( (int) $settings['hamburger_menu_logo']['id'], 'full' );
			if ( $logo_src && ! empty( $logo_src[1] ) && ! empty( $logo_src[2] ) ) {
				$logo_size = [ (int) $logo_src[1], (int) $logo_src[2] ];
			}
		}
		$logo_link = 'custom' === $settings['hamburger_menu_logo_link']
			? ( $settings['hamburger_custom_link']['url'] ?? home_url() )
			: home_url();
		?>
		<?php
			// Anti-flash. The panel is only pushed out of view by `left: -450px` in
			// nav-menu.css, so until that file lands — per-widget asset mode puts the
			// link in the footer, and a cached page can outlive a stylesheet — the
			// wrapper paints inline at the top of the header. `hidden` lets the UA
			// sheet hide it on the first paint; the author rule below wins on origin,
			// so the styled off-screen panel is back the moment the CSS arrives. The
			// JS drops the attribute while the panel is open, so assistive tech that
			// reads the attribute rather than the computed style never sees a live
			// dialog marked hidden.
		?>
		<div class="sa-offcanvas-wrapper"
			hidden
			id="<?php echo esc_attr( $id ); ?>-offcanvas"
			role="dialog"
			aria-modal="true"
			<?php // aria-labelledby pointed at `sky-offcanvas-title-{id}`, an element no branch ever renders — a dangling IDREF names nothing, so the dialog was anonymous. A literal label is the honest fix; the panel has no visible heading to point at. ?>
			aria-label="<?php echo esc_attr__( 'Menu', 'sky-elementor-addons' ); ?>">

			<div class="sky-offcanvas-content">
				<div class="sky-offcanvas-header sa-d-flex sa-justify-content-between sa-align-items-center">

					<div class="sky-offcanvas-logo">
						<?php if ( ! empty( $logo_url ) ) : ?>
							<a href="<?php echo esc_url( $logo_link ); ?>"
								class="sky-logo-link"
								<?php echo 'custom' === $settings['hamburger_menu_logo_link'] ? 'target="_blank" rel="noopener noreferrer"' : ''; ?>>
								<img src="<?php echo esc_url( $logo_url ); ?>"
									alt="<?php echo esc_attr__( 'Menu Logo', 'sky-elementor-addons' ); ?>"
									<?php if ( $logo_size ) : ?>
									width="<?php echo esc_attr( $logo_size[0] ); ?>"
									height="<?php echo esc_attr( $logo_size[1] ); ?>"
									<?php endif; ?>
									class="sky-logo-img">
							</a>
						<?php endif; ?>
					</div>

					<div>
						<?php // Same nameless-control bug as the hamburger: the cross is a bare <svg>. ?>
						<a class="sa-hb-btn-close"
							href="javascript:void(0);"
							role="button"
							aria-label="<?php echo esc_attr__( 'Close menu', 'sky-elementor-addons' ); ?>"
							data-modal-id="<?php echo esc_attr( $id ); ?>-offcanvas">
							<?php $this->render_cross_icon(); ?>
						</a>
					</div>

				</div><!-- .sky-offcanvas-header -->

				<div class="sky-offcanvas-body">
					<nav role="navigation"
						aria-label="<?php echo esc_attr__( 'Mobile menu', 'sky-elementor-addons' ); ?>">
						<?php call_user_func( $body_callback, $id ); ?>
					</nav>
				</div><!-- .sky-offcanvas-body -->

			</div><!-- .sky-offcanvas-content -->
		</div><!-- .sa-offcanvas-wrapper -->

		<?php
			// Sibling of the panel, not a child. Inside it, the panel's own background
			// painted underneath the overlay colour and got tinted by it — see the
			// z-index note in nav-menu.less. `data-modal-id` replaces the closest('[id]')
			// lookup the close handler used while it was nested.
		?>
		<div class="sky-offcanvas-overlay"
			aria-hidden="true"
			data-modal-id="<?php echo esc_attr( $id ); ?>-offcanvas"></div>
		<?php
	}

	/**
	 * Dispatch and render the hamburger offcanvas modal.
	 *
	 * @param string $id Widget element ID
	 */
	public function hamburger_offcanvas( $id ) {
		$settings = $this->get_settings_for_display();

		if ( 'custom' === $settings['menu_type'] ) {
			if ( empty( $settings['nav_menus'] ) ) {
				return;
			}
			// Custom mode — build offcanvas body from repeater
			$this->render_offcanvas_shell(
				$id,
				function () use ( $settings ) {
					echo '<ul class="sa-offcanvas" data-menu-style="accordion">';
					echo $this->render_custom_nav_items( $settings['nav_menus'] ); // phpcs:ignore WordPress.Security.EscapeOutput
					echo '</ul>';
				}
			);
			return;
		}

		// Dynamic mode — build offcanvas body from WP nav menu
		if ( empty( $settings['select_menu'] ) ) {
			return;
		}

		$nav_menu = wp_get_nav_menu_object( $settings['select_menu'] );
		if ( ! $nav_menu ) {
			return;
		}

		$nav_args = [
			'fallback_cb'    => false,
			'container'      => false,
			'menu_class'     => 'sa-offcanvas',
			'items_wrap'     => '<ul class="%2$s" data-menu-style="accordion">%3$s</ul>',
			'theme_location' => 'hamburger_navmenu',
			'menu'           => $nav_menu,
			'echo'           => false,
			'depth'          => 0,
			'walker'         => new \Sky_Addons\Modules\NavMenu\Nav_Menu_Walker(),
		];

		$this->render_offcanvas_shell(
			$id,
			function () use ( $nav_args, $nav_menu, $settings ) {
				echo wp_nav_menu( apply_filters( 'sky_offcanvas_nav_menu_args', $nav_args, $nav_menu, $settings ) );
			}
		);
	}

	protected function render() {
		$settings  = $this->get_settings_for_display();
		$id        = 'sky-navmenu-' . $this->get_id();
		$is_custom = 'custom' === ( $settings['trigger_source'] ?? 'button' );
		$trigger   = $is_custom && ! empty( $settings['trigger_selector'] ) ? $settings['trigger_selector'] : false;

		$this->render_responsive_style();

		$this->add_render_attribute(
			'navmenu',
			[
				'class'         => [ 'sky-nav-menu-wrapper', 'sky-nav-horizontal' ],
				'id'            => $id,
				'data-settings' => wp_json_encode(
					[
						'id'               => $id,
						'animation_speed'  => $settings['sub_menu_speed'],
						'trigger_selector' => $trigger,
						// Tells Pro's copy of the script (still bundled until Pro drops it) to stand down.
						'core'             => true,
					]
				),
			]
		);
		?>
		<nav <?php $this->print_render_attribute_string( 'navmenu' ); ?>>
		<?php
		if ( 'custom' === $settings['menu_type'] ) {
			$this->custom_nav_menu();
		} else {
			$this->render_dynamic_nav_menu( $settings );
		}
		?>
		</nav>
		<?php
		if ( ! $is_custom ) {
			$this->render_hamburger_button( $settings, $id );
		}
		$this->hamburger_offcanvas( $id );
	}

	/**
	 * Output a scoped inline style that collapses the horizontal menu to the
	 * offcanvas panel at the chosen breakpoint, using Elementor's configured
	 * breakpoint values (respects custom breakpoints). Scoped to the widget
	 * wrapper because the hamburger wrapper is a sibling of the <nav>.
	 *
	 * The selector stacks the widget class onto the element class — (0,3,0) — so it
	 * outranks the defaults it has to overturn, `.elementor-widget-sky-nav-menu
	 * .sa-hb-wrapper{display:none}` and `… .sky-nav-menu-wrapper{display:flex}`, both
	 * (0,2,0). Matching specificity would not do: this style is printed while the body
	 * renders, but in per-widget asset mode the widget's stylesheet <link> is enqueued
	 * through Elementor's dependency chain and lands in the footer — so the vendor rule
	 * is always the later one and would win every tie, leaving the hamburger hidden at
	 * every width.
	 */
	protected function render_responsive_style() {
		$settings = $this->get_settings_for_display();
		$bp       = $settings['responsive_breakpoint'] ?? 'tablet';
		$sel      = '.elementor-widget-sky-nav-menu.elementor-element-' . $this->get_id();
		$rules    = $sel . ' .sky-nav-horizontal{display:none}' . $sel . ' .sa-hb-wrapper{display:flex}';

		if ( 'desktop' === $bp ) {
			echo '<style>' . $rules . '</style>'; // phpcs:ignore WordPress.Security.EscapeOutput
			return;
		}

		$active = \Elementor\Plugin::$instance->breakpoints->get_active_breakpoints();
		$value  = isset( $active[ $bp ] ) ? (int) $active[ $bp ]->get_value() : ( 'mobile' === $bp ? 767 : 1024 );

		echo '<style>@media(max-width:' . esc_attr( $value ) . 'px){' . $rules . '}</style>'; // phpcs:ignore WordPress.Security.EscapeOutput
	}

	/**
	 * Render default hamburger icon SVG.
	 */
	protected function render_default_hamburger_icon() {
		?>
		<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path d="M 4 7 L 4 9 L 28 9 L 28 7 Z M 4 15 L 4 17 L 28 17 L 28 15 Z M 4 23 L 4 25 L 28 25 L 28 23 Z"/></svg>
		<?php
	}

	/**
	 * Render close (×) icon SVG.
	 */
	protected function render_cross_icon() {
		?>
		<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
		<path d="M0 14.545L1.455 16 8 9.455 14.545 16 16 14.545 9.455 8 16 1.455 14.545 0 8 6.545 1.455 0 0 1.455 6.545 8z" fill-rule="evenodd"/>
		</svg>
		<?php
	}
}
