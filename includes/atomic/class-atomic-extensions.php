<?php
/**
 * Sky extensions on Elementor V4 (atomic) elements.
 *
 * Spec: .ai/features/atomic-support/02-extensions-spec.md
 *
 * A small registry. An extension module registers a "port": its own atomic props (new
 * `sa_at_*` keys, never the legacy ones), a section of atomic controls, and a map that turns
 * the atomic values into the legacy settings shape its existing JS handler already reads.
 * On render the legacy-shaped settings go into a `data-sa-atomic` attribute on the element;
 * the bridge script runs the extension's own handler with them. Classic elements are never
 * touched by this class.
 *
 * @package Sky_Addons
 */

namespace Sky_Addons\Includes\Atomic;

defined( 'ABSPATH' ) || exit;

class Atomic_Extensions {

	const HANDLE = 'sky-atomic-extensions';

	private static $instance = null;

	private static $ports = [];

	/**
	 * Built prop types, by key. get_props_schema() runs for every atomic element render.
	 */
	private static $prop_types = [];

	/**
	 * Open output buffers: [ element object id, config, attributes, classes, ob level ].
	 */
	private $stack = [];

	public static function is_supported() {
		return class_exists( '\Sky_Addons\Includes\Atomic\Atomic_Template_Styles', false )
			&& Atomic_Template_Styles::is_supported()
			&& class_exists( '\Elementor\Modules\AtomicWidgets\Controls\Section' )
			&& class_exists( '\Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type' )
			&& class_exists( '\Elementor\Modules\AtomicWidgets\PropDependencies\Manager' )
			&& class_exists( '\WP_HTML_Tag_Processor' );
	}

	/**
	 * Register an extension port. Deferred to elementor/init; a no-op when atomic is unavailable.
	 *
	 * @param array|callable $port Port array, or a callable returning it (built late, so
	 *                             translations load after init): id, label, targets
	 *                             (widget|container), enable, props, map, scripts, styles,
	 *                             classes, attributes (callable).
	 */
	public static function register( $port ) {
		// The atomic experiment state is known only after elementor/init.
		if ( ! did_action( 'elementor/init' ) ) {
			add_action(
				'elementor/init',
				static function () use ( $port ) {
					self::register( $port );
				}
			);
			return true;
		}

		try {
			if ( ! self::is_supported() ) {
				return false;
			}

			if ( is_callable( $port ) ) {
				$port = call_user_func( $port );
			}

			if ( ! is_array( $port ) || empty( $port['id'] ) || empty( $port['enable'] ) ) {
				return false;
			}

			self::$ports[ $port['id'] ] = wp_parse_args(
				$port,
				[
					'label'      => '',
					'targets'    => [ 'widget' ],
					'props'      => [],
					'map'        => [],
					'scripts'    => [],
					'styles'     => [],
					'classes'    => [],
					'attributes' => null,
				]
			);

			self::instance();

			return true;
		} catch ( \Throwable $e ) {
			return false;
		}
	}

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}

	private function __construct() {
		add_filter( 'elementor/atomic-widgets/props-schema', [ $this, 'add_schema' ], 20 );
		add_filter( 'elementor/atomic-widgets/controls', [ $this, 'add_controls' ], 30, 2 );
		// Last to open, first to close: a buffer of another plugin always encloses ours.
		add_action( 'elementor/frontend/before_render', [ $this, 'before_render' ], PHP_INT_MAX );
		add_action( 'elementor/frontend/after_render', [ $this, 'after_render' ], PHP_INT_MIN );
		add_action( 'elementor/preview/enqueue_scripts', [ $this, 'enqueue_bridge' ] );
		// Element-cache hits skip before_render, so nothing was enqueued: catch it here.
		add_filter( 'elementor/frontend/the_content', [ $this, 'enqueue_for_content' ] );
	}

	/* ---------------------------------------------------------------- schema + controls */

	public function add_schema( $schema ) {
		if ( ! is_array( $schema ) ) {
			return $schema;
		}

		try {
			foreach ( self::$ports as $port ) {
				foreach ( $port['props'] as $key => $prop ) {
					if ( isset( $schema[ $key ] ) ) {
						continue;
					}
					if ( ! isset( self::$prop_types[ $key ] ) ) {
						self::$prop_types[ $key ] = $this->make_prop_type( $port, $key, $prop );
					}
					// A copy, so nothing Elementor sets on one schema leaks into another.
					$schema[ $key ] = clone self::$prop_types[ $key ];
				}
			}
		} catch ( \Throwable $e ) {
			return $schema;
		}

		return $schema;
	}

	private function make_prop_type( array $port, $key, array $prop ) {
		$default = $prop['default'] ?? null;

		switch ( $prop['type'] ) {
			case 'bool':
				$type = \Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type::make()->default( (bool) $default );
				break;
			case 'number':
				$type = \Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type::make();
				if ( null !== $default ) {
					$type->default( $default );
				}
				break;
			default:
				$type = \Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type::make()->default( (string) $default );
				if ( 'select' === $prop['type'] && ! empty( $prop['options'] ) ) {
					$type->enum( array_map( 'strval', array_keys( $prop['options'] ) ) );
				}
		}

		if ( $key !== $port['enable'] ) {
			$deps = \Elementor\Modules\AtomicWidgets\PropDependencies\Manager::make( 'and' )
				->where( [ 'operator' => 'eq', 'path' => [ $port['enable'] ], 'value' => true, 'effect' => 'hide' ] );

			if ( ! empty( $prop['group'] ) ) {
				$deps->where( [ 'operator' => 'eq', 'path' => [ $prop['group'] ], 'value' => true, 'effect' => 'hide' ] );
			}

			$type->set_dependencies( $deps->get() );
		}

		return $type;
	}

	public function add_controls( $controls, $element = null ) {
		if ( ! is_array( $controls ) || ! is_object( $element ) ) {
			return $controls;
		}

		try {
			$target = $this->target_of( $element );
			$schema = $element::get_props_schema();

			foreach ( self::$ports as $id => $port ) {
				if ( ! in_array( $target, (array) $port['targets'], true ) ) {
					continue;
				}

				$items = [];
				foreach ( $port['props'] as $key => $prop ) {
					if ( ! isset( $schema[ $key ] ) ) {
						continue 2; // Schema not extended for this element: skip the section.
					}
					$items[] = $this->make_control( $key, $prop );
				}

				$controls[] = \Elementor\Modules\AtomicWidgets\Controls\Section::make()
					->set_id( 'sky-atomic-' . $id )
					->set_label( $port['label'] )
					->set_items( $items );
			}
		} catch ( \Throwable $e ) {
			return $controls;
		}

		return $controls;
	}

	private function make_control( $key, array $prop ) {
		$ns = '\Elementor\Modules\AtomicWidgets\Controls\Types\\';

		switch ( $prop['type'] ) {
			case 'bool':
				$control = call_user_func( [ $ns . 'Switch_Control', 'bind_to' ], $key );
				break;
			case 'number':
				$control = call_user_func( [ $ns . 'Number_Control', 'bind_to' ], $key );
				if ( isset( $prop['min'] ) ) {
					$control->set_min( (int) $prop['min'] );
				}
				if ( isset( $prop['max'] ) ) {
					$control->set_max( (int) $prop['max'] );
				}
				break;
			case 'select':
				$options = [];
				foreach ( $prop['options'] as $value => $label ) {
					$options[] = [ 'value' => (string) $value, 'label' => $label ];
				}
				$control = call_user_func( [ $ns . 'Select_Control', 'bind_to' ], $key )->set_options( $options );
				break;
			case 'textarea':
				$control = call_user_func( [ $ns . 'Textarea_Control', 'bind_to' ], $key );
				break;
			default:
				$control = call_user_func( [ $ns . 'Text_Control', 'bind_to' ], $key );
		}

		return $control->set_label( $prop['label'] );
	}

	/**
	 * The id Elementor prints as data-interaction-id (components render with an origin id).
	 */
	public static function interaction_id( $element ) {
		$origin = method_exists( $element, 'get_data' ) ? $element->get_data( 'origin_id' ) : null;

		return (string) ( ( is_scalar( $origin ) && '' !== (string) $origin ) ? $origin : $element->get_id() );
	}

	private function target_of( $element ) {
		return $element instanceof \Elementor\Modules\AtomicWidgets\Elements\Base\Atomic_Widget_Base ? 'widget' : 'container';
	}

	/* ---------------------------------------------------------------- render */

	public function before_render( $element ) {
		try {
			if ( ! is_object( $element ) || ! method_exists( $element, 'get_atomic_settings' ) ) {
				return;
			}

			$target = $this->target_of( $element );
			$raw    = $element->get_settings();
			$active = [];

			foreach ( self::$ports as $id => $port ) {
				// Cheap check on the raw prop before resolving anything.
				if ( in_array( $target, (array) $port['targets'], true ) && ! empty( $raw[ $port['enable'] ]['value'] ) ) {
					$active[ $id ] = $port;
				}
			}

			if ( empty( $active ) ) {
				return;
			}

			$values  = $element->get_atomic_settings();
			$config  = [];
			$attrs   = [];
			$classes = [];

			foreach ( $active as $id => $port ) {
				if ( empty( $values[ $port['enable'] ] ) ) {
					continue;
				}

				$config[ $id ] = self::to_legacy( $port['map'], $values );
				$classes       = array_merge( $classes, (array) $port['classes'] );

				if ( is_callable( $port['attributes'] ) ) {
					$attrs = array_merge( $attrs, (array) call_user_func( $port['attributes'], $values, $element ) );
				}

				array_map( 'wp_enqueue_script', (array) $port['scripts'] );
				array_map( 'wp_enqueue_style', (array) $port['styles'] );
			}

			if ( empty( $config ) ) {
				return;
			}

			$this->enqueue_bridge();

			ob_start();
			$this->stack[] = [ spl_object_id( $element ), $config, $attrs, $classes, ob_get_level() ];
		} catch ( \Throwable $e ) {
			return;
		}
	}

	public function after_render( $element ) {
		if ( empty( $this->stack ) || ! is_object( $element ) ) {
			return;
		}

		// Find this element's entry; anything above it is stale (a child render that threw).
		$oid = spl_object_id( $element );
		$top = null;
		for ( $i = count( $this->stack ) - 1; $i >= 0; $i-- ) {
			if ( $oid === $this->stack[ $i ][0] ) {
				$top         = $this->stack[ $i ];
				$this->stack = array_slice( $this->stack, 0, $i );
				break;
			}
		}

		if ( null === $top ) {
			return;
		}

		// Buffers on top were left open inside this element (a child render that threw). Flush
		// them into ours, so ours is always closed here.
		while ( ob_get_level() > $top[4] ) {
			if ( ! ob_end_flush() ) {
				return;
			}
		}

		// Someone else already closed our buffer: nothing is left to close.
		if ( ob_get_level() !== $top[4] ) {
			return;
		}

		$html = ob_get_clean();
		if ( false === $html ) {
			return;
		}

		try {
			$html = $this->inject( $html, self::interaction_id( $element ), $top );
		} catch ( \Throwable $e ) { // phpcs:ignore Generic.CodeAnalysis.EmptyStatement.DetectedCatch
			// Print the element untouched.
		}

		echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Elementor's own escaped element output.
	}

	private function inject( $html, $id, array $entry ) {
		list( , $config, $attrs, $classes ) = $entry;

		$tags = new \WP_HTML_Tag_Processor( $html );

		// The element root carries data-interaction-id="{id}"; it is the first tag in practice.
		for ( $i = 0; $i < 5 && $tags->next_tag(); $i++ ) {
			if ( $id !== (string) $tags->get_attribute( 'data-interaction-id' ) ) {
				continue;
			}

			$tags->set_attribute( 'data-sa-atomic', wp_json_encode( $config ) );
			$tags->set_attribute( 'data-sa-atomic-ext', implode( ' ', array_keys( $config ) ) );

			foreach ( $attrs as $name => $value ) {
				$tags->set_attribute( $name, (string) $value );
			}
			foreach ( $classes as $class ) {
				$tags->add_class( $class );
			}

			return $tags->get_updated_html();
		}

		return $html;
	}

	/**
	 * Atomic values → the legacy settings shape. Mirrored in the bridge script (editor).
	 *
	 * Rules: [ 'raw', key ] value · [ 'yes', key ] bool → 'yes'/'' · [ 'size', key ] slider
	 * · [ 'range', [ from_key, to_key ] ] two-handle slider · [ 'const', value ]
	 * · [ 'editor', key ] raw, editor preview only (skipped here).
	 */
	public static function to_legacy( array $map, array $values ) {
		$num = function ( $key ) use ( $values ) {
			$v = $values[ $key ] ?? null;
			return is_numeric( $v ) ? 0 + $v : '';
		};

		$out = [];

		foreach ( $map as $legacy => $rule ) {
			$arg = $rule[1] ?? null;

			switch ( $rule[0] ) {
				case 'editor':
					break; // Editor-only value (e.g. tooltip content goes in its own escaped attribute).
				case 'const':
					$out[ $legacy ] = $arg;
					break;
				case 'yes':
					$out[ $legacy ] = empty( $values[ $arg ] ) ? '' : 'yes';
					break;
				case 'size':
					$out[ $legacy ] = [ 'unit' => 'px', 'size' => $num( $arg ), 'sizes' => [] ];
					break;
				case 'range':
					$out[ $legacy ] = [
						'unit'  => 'px',
						'size'  => '',
						'sizes' => [
							'from' => $num( $arg[0] ),
							'to'   => $num( $arg[1] ),
						],
					];
					break;
				default:
					$v              = $values[ $arg ] ?? '';
					$out[ $legacy ] = is_scalar( $v ) ? $v : '';
			}
		}

		return $out;
	}

	/* ---------------------------------------------------------------- scripts */

	public function enqueue_bridge() {
		try {
			if ( ! wp_script_is( self::HANDLE, 'registered' ) ) {
				wp_register_script(
					self::HANDLE,
					plugins_url( 'assets/sky-atomic-extensions.js', __FILE__ ),
					[ 'jquery', 'elementor-frontend' ],
					defined( 'SKY_ADDONS_VERSION' ) ? SKY_ADDONS_VERSION : false,
					true
				);
				wp_localize_script( self::HANDLE, 'SkyAtomicExtConfig', [ 'ports' => $this->client_ports() ] );
			}

			wp_enqueue_script( self::HANDLE );
		} catch ( \Throwable $e ) {
			return;
		}
	}

	/**
	 * What the editor bridge needs to build settings from the live model.
	 */
	private function client_ports() {
		$ports = [];

		foreach ( self::$ports as $id => $port ) {
			$defaults = [];
			foreach ( $port['props'] as $key => $prop ) {
				$defaults[ $key ] = $prop['default'] ?? null;
			}

			$ports[ $id ] = [
				'enable'   => $port['enable'],
				'targets'  => array_values( (array) $port['targets'] ),
				'classes'  => array_values( (array) $port['classes'] ),
				'map'      => $port['map'],
				'defaults' => $defaults,
			];
		}

		return $ports;
	}

	public function enqueue_for_content( $content ) {
		try {
			if ( ! is_string( $content ) || false === strpos( $content, 'data-sa-atomic-ext=' ) ) {
				return $content;
			}

			if ( preg_match_all( '/data-sa-atomic-ext="([a-z0-9\- ]+)"/', $content, $m ) ) {
				$ids = array_unique( preg_split( '/\s+/', implode( ' ', $m[1] ), -1, PREG_SPLIT_NO_EMPTY ) );
				foreach ( $ids as $id ) {
					if ( isset( self::$ports[ $id ] ) ) {
						array_map( 'wp_enqueue_script', (array) self::$ports[ $id ]['scripts'] );
						array_map( 'wp_enqueue_style', (array) self::$ports[ $id ]['styles'] );
					}
				}
				$this->enqueue_bridge();
			}
		} catch ( \Throwable $e ) {
			return $content;
		}

		return $content;
	}
}
