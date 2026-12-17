<?php

namespace Sky_Addons\Modules\NavMenu;

use Sky_Addons\Base\Module_Base;

class Module extends Module_Base {

	public function __construct() {
		parent::__construct();
	}

	public function get_name() {
		return 'nav-menu';
	}

	public function get_widgets() {
		return [
			'Nav_Menu',
		];
	}
}

class Nav_Menu_Walker extends \Walker_Nav_Menu {

	public function start_lvl( &$output, $depth = 0, $args = [] ) {
		// `hidden` mirrors the custom-mode dropdown — the submenu is hidden only by
		// nav-menu.css, which loads from the footer in per-widget asset mode. The JS
		// drops the attribute when the dropdown or accordion opens.
		$output .= '<ul class="sky-nav-menu-dropdown-nav" hidden>';
	}

	public function end_lvl( &$output, $depth = 0, $args = [] ) {
		$output .= '</ul>';
	}

	public function start_el( &$output, $item, $depth = 0, $args = [], $id = 0 ) {
		$data    = [];
		$class   = '';
		$classes = empty( $item->classes ) ? [] : (array) $item->classes;
		if ( $classes ) {
			$class = trim( preg_replace( '/menu-item(.+)/', '', implode( ' ', $classes ) ) );
		}
		// new class
		$classes = [];
		// $data['style'] = '';

		if ( $args->walker->has_children ) {
			$classes[] = ' sky-nav-menu-parent ';
		}

		if ( $item->current || $item->current_item_parent || $item->current_item_ancestor ) {
			$classes[] = ' sky-active';
		}
		if ( $item->dropdown_child && $depth > 0 ) {
			$classes[] = ' sub-dropdown';
		}
		// set id
		$data['data-id'] = $item->ID;

		// is current item ?
		if ( in_array( 'current-menu-item', $classes ) || in_array( 'current_page_item', $classes ) ) {
			$data['data-menu-active'] = 2;

			// home/frontpage item
		} elseif ( 'index.php' === preg_replace( '/#(.+)$/', '', $item->url ) && ( is_home() || is_front_page() ) ) {
			$data['data-menu-active'] = 2;
		}
		if ( $item->full_width ) {
			$data['full_width'] = $item->full_width;
		} elseif ( $item->style_position ) {
			if ( 'bottom-left' === $item->style_position ) {
				$data_uk_dropdown = ( is_rtl() ) ? 'bottom-right' : 'bottom-left';
			} elseif ( 'bottom-right' === $item->style_position ) {
				$data_uk_dropdown = ( is_rtl() ) ? 'bottom-left' : 'bottom-right';
			} else {
				$data_uk_dropdown = $item->style_position;
			}
			$data['dropdown_style'] = ( $data_uk_dropdown );
		}
		$attributes = '';
		foreach ( $data as $name => $value ) {
			$attributes .= sprintf( ' %s="%s"', $name, $value );
		}

		// create item output
		$id = apply_filters( 'nav_menu_item_id', '', $item, $args );

		if ( $classes ) {
			$class .= implode( ' ', $classes );
		}
		if ( $class ) {
			$class = ' class="' . $class . '"';
		} else {
			$class = '';
		}

		$output .= '<li' . $attributes . $class . '>';

		// set link attributes
		$attributes = '';
		foreach ( [
			'attr_title' => 'title',
			'target'     => 'target',
			'xfn'        => 'rel',
			'url'        => 'href',
		] as $var => $attr ) {
			if ( ! empty( $item->$var ) ) {
				$attributes .= sprintf( ' %s="%s"', $attr, $item->$var );
			}
		}

		// escape link title
		// $item->title = $item->title; //htmlspecialchars($item->title, ENT_COMPAT, "UTF-8");
		$classes = trim( preg_replace( '/menu-item(.+)/', '', implode( ' ', $classes ) ) );

		// is separator ?
		if ( '#' === $item->url ) {
			$isline = preg_match( '/^\s*\-+\s*$/', $item->title );

			$type = 'header';
			if ( $isline ) {
				$type = 'separator-line';
			} elseif ( $item->hasChildren ) {
				$type = 'separator-text';
			}

			$format     = '%s<a href="#" %s>%s</a>%s';
			$classes   .= ' seperator';
			$attributes = ' class="' . $classes . '" data-type="' . $type . '"';
		} else {
			$format = '%s<a%s>%s</a>%s';
		}

		// create link output
		$item_output = sprintf( $format, $args->before, $attributes, $args->link_before . apply_filters( 'the_title', $item->title, $item->ID ) . $args->link_after, $args->after );

		$output .= apply_filters( 'walker_nav_menu_start_el', $item_output, $item, $depth, $args );
	}

	public function end_el( &$output, $item, $depth = 0, $args = [], $id = 0 ) {
		$output .= '</li>';
	}

	public function display_element( $element, &$children_elements, $max_depth, $depth, $args, &$output ) {
		// attach to element so that it's available in start_el()
		$element->hasChildren = isset( $children_elements[ $element->ID ] ) && ! empty( $children_elements[ $element->ID ] );

		return parent::display_element( $element, $children_elements, $max_depth, $depth, $args, $output );
	}
}
