<?php

namespace Sky_Addons\Starter_Sites;

defined( 'ABSPATH' ) || exit;

/**
 * Reads the list of ready websites and downloads one kit zip.
 *
 * A download URL is never taken from the browser. The browser sends a kit slug;
 * the URL is looked up in the index that this class fetched from INDEX_URL, and
 * it must be an HTTPS URL on an allowed host.
 */
class Kits_Api {

	/**
	 * The generated index of every ready website.
	 */
	const INDEX_URL = 'https://templates.skyaddons.com/starter-sites/index.json';

	/**
	 * Kit files may only come from this domain or one of its subdomains.
	 */
	const ALLOWED_DOMAIN = 'skyaddons.com';

	const CACHE_KEY = 'sky_addons_starter_sites_index';

	const CACHE_TTL = 12 * HOUR_IN_SECONDS;

	/**
	 * Largest kit zip that is accepted, in bytes.
	 */
	const MAX_ZIP_SIZE = 100 * MB_IN_BYTES;

	/**
	 * The index: `kits` (list), `categories` (slug => label) and `groups` (filter groups of categories).
	 *
	 * @param bool $force Skip the cache.
	 *
	 * @return array|\WP_Error
	 */
	public static function get_index( $force = false ) {
		$index = $force ? false : get_transient( self::CACHE_KEY );

		if ( is_array( $index ) ) {
			return $index;
		}

		$response = wp_safe_remote_get(
			self::INDEX_URL,
			[
				'timeout'            => 15,
				'redirection'        => 0,
				'reject_unsafe_urls' => true,
			]
		);

		if ( is_wp_error( $response ) || 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return new \WP_Error( 'sky_kits_unreachable', esc_html__( 'The ready websites list could not be loaded. Please try again in a moment.', 'sky-elementor-addons' ) );
		}

		$data = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( ! is_array( $data ) || empty( $data['kits'] ) || ! is_array( $data['kits'] ) ) {
			return new \WP_Error( 'sky_kits_invalid', esc_html__( 'The ready websites list is not valid. Please try again later.', 'sky-elementor-addons' ) );
		}

		$index = [
			'kits'       => [],
			'categories' => [],
			'groups'     => [],
		];

		foreach ( $data['kits'] as $kit ) {
			$kit = self::normalize_kit( $kit );

			if ( $kit ) {
				$index['kits'][ $kit['slug'] ] = $kit;
			}
		}

		if ( ! empty( $data['categories'] ) && is_array( $data['categories'] ) ) {
			foreach ( $data['categories'] as $slug => $label ) {
				if ( is_scalar( $label ) ) {
					$index['categories'][ sanitize_key( $slug ) ] = sanitize_text_field( (string) $label );
				}
			}
		}

		if ( ! empty( $data['groups'] ) && is_array( $data['groups'] ) ) {
			foreach ( array_slice( $data['groups'], 0, 20 ) as $group ) {
				if ( ! is_array( $group ) || empty( $group['slug'] ) || empty( $group['label'] ) || ! is_scalar( $group['slug'] ) || ! is_scalar( $group['label'] ) || empty( $group['categories'] ) || ! is_array( $group['categories'] ) ) {
					continue;
				}

				$index['groups'][] = [
					'slug'       => sanitize_key( (string) $group['slug'] ),
					'label'      => sanitize_text_field( (string) $group['label'] ),
					'categories' => array_values( array_map( 'sanitize_key', array_filter( $group['categories'], 'is_scalar' ) ) ),
				];
			}
		}

		set_transient( self::CACHE_KEY, $index, self::CACHE_TTL );

		return $index;
	}

	/**
	 * One kit from the index.
	 *
	 * @param string $slug Kit slug.
	 *
	 * @return array|\WP_Error
	 */
	public static function get_kit( $slug ) {
		$index = self::get_index();

		if ( is_wp_error( $index ) ) {
			return $index;
		}

		$slug = is_scalar( $slug ) ? sanitize_key( (string) $slug ) : '';

		if ( '' === $slug || ! isset( $index['kits'][ $slug ] ) ) {
			return new \WP_Error( 'sky_kit_unknown', esc_html__( 'This ready website was not found.', 'sky-elementor-addons' ) );
		}

		return $index['kits'][ $slug ];
	}

	/**
	 * Kit data that is safe to send to the browser (no download URL).
	 *
	 * @param array $kit Normalized kit.
	 *
	 * @return array
	 */
	public static function public_kit( array $kit ) {
		unset( $kit['zip_url'], $kit['sha256'], $kit['extras_url'], $kit['extras_sha256'] );

		return $kit;
	}

	/**
	 * Download a kit zip to a temporary file and verify it.
	 *
	 * @param array $kit Normalized kit.
	 *
	 * @return string|\WP_Error Path of the zip file.
	 */
	public static function download( array $kit ) {
		return self::download_file( $kit, $kit['zip_url'], $kit['sha256'], self::MAX_ZIP_SIZE );
	}

	/**
	 * Download one file of a kit to a temporary file and verify its checksum.
	 *
	 * @param array  $kit    Normalized kit.
	 * @param string $url    URL from the index.
	 * @param string $sha256 Checksum from the index.
	 * @param int    $limit  Largest size in bytes.
	 *
	 * @return string|\WP_Error Path of the file.
	 */
	public static function download_file( array $kit, $url, $sha256, $limit ) {
		if ( ! self::is_allowed_url( $url ) || '' === $sha256 ) {
			return new \WP_Error( 'sky_kit_url', esc_html__( 'This ready website cannot be downloaded.', 'sky-elementor-addons' ) );
		}

		if ( ! function_exists( 'wp_tempnam' ) ) {
			require_once ABSPATH . 'wp-admin/includes/file.php';
		}

		$file = wp_tempnam( 'sky-kit-' . $kit['slug'] . '.zip' );

		if ( ! $file ) {
			return new \WP_Error( 'sky_kit_tmp', esc_html__( 'A temporary file could not be created. Please check the folder permissions of your site.', 'sky-elementor-addons' ) );
		}

		$args = [
			'timeout'             => 120,
			'redirection'         => 0,
			'reject_unsafe_urls'  => true,
			'stream'              => true,
			'filename'            => $file,
			'limit_response_size' => $limit,
		];

		/**
		 * Filters the request that downloads a kit zip.
		 *
		 * Sky Addons Pro adds the license data here, so the server can check it
		 * before it sends a Pro kit. The URL itself cannot be changed.
		 *
		 * @param array $args Request arguments.
		 * @param array $kit  The kit that is being downloaded.
		 */
		$filtered = apply_filters( 'sky_addons_starter_sites_download_args', $args, $kit );

		if ( is_array( $filtered ) ) {
			// These are not negotiable, whatever a filter returned.
			$args = array_merge(
				$filtered,
				[
					'redirection'         => 0,
					'reject_unsafe_urls'  => true,
					'stream'              => true,
					'filename'            => $file,
					'limit_response_size' => $limit,
				]
			);
		}

		$response = wp_safe_remote_get( $url, $args );
		$code     = is_wp_error( $response ) ? 0 : (int) wp_remote_retrieve_response_code( $response );

		if ( 200 !== $code ) {
			wp_delete_file( $file );

			if ( in_array( $code, [ 401, 403 ], true ) ) {
				return new \WP_Error( 'sky_kit_license', esc_html__( 'This ready website needs an active Sky Addons Pro license.', 'sky-elementor-addons' ) );
			}

			return new \WP_Error( 'sky_kit_download', esc_html__( 'The ready website could not be downloaded. Please try again.', 'sky-elementor-addons' ) );
		}

		if ( ! hash_equals( $sha256, (string) hash_file( 'sha256', $file ) ) ) {
			wp_delete_file( $file );

			return new \WP_Error( 'sky_kit_checksum', esc_html__( 'The downloaded file is damaged. Please try again.', 'sky-elementor-addons' ) );
		}

		return $file;
	}

	/**
	 * Whether a URL is an HTTPS URL on the allowed domain.
	 *
	 * @param string $url URL to check.
	 *
	 * @return bool
	 */
	public static function is_allowed_url( $url ) {
		if ( ! is_string( $url ) || '' === $url ) {
			return false;
		}

		$scheme = wp_parse_url( $url, PHP_URL_SCHEME );
		$host   = wp_parse_url( $url, PHP_URL_HOST );

		if ( 'https' !== $scheme || ! is_string( $host ) ) {
			return false;
		}

		$host   = strtolower( $host );
		$domain = self::ALLOWED_DOMAIN;

		return $host === $domain || substr( $host, -strlen( '.' . $domain ) ) === '.' . $domain;
	}

	/**
	 * Keep only the keys that are used, each with a known type.
	 *
	 * @param mixed $kit Raw kit row from the index.
	 *
	 * @return array|null Null when the row cannot be used.
	 */
	private static function normalize_kit( $kit ) {
		if ( ! is_array( $kit ) || empty( $kit['slug'] ) || empty( $kit['title'] ) || ! is_scalar( $kit['slug'] ) || ! is_scalar( $kit['title'] ) ) {
			return null;
		}

		$slug = sanitize_key( (string) $kit['slug'] );

		if ( '' === $slug ) {
			return null;
		}

		$text = static function ( $key ) use ( $kit ) {
			return isset( $kit[ $key ] ) && is_scalar( $kit[ $key ] ) ? sanitize_text_field( (string) $kit[ $key ] ) : '';
		};

		$url = static function ( $key ) use ( $kit ) {
			$value = isset( $kit[ $key ] ) && is_string( $kit[ $key ] ) ? esc_url_raw( $kit[ $key ], [ 'https' ] ) : '';

			return self::is_allowed_url( $value ) ? $value : '';
		};

		$hash = static function ( $key ) use ( $text ) {
			$value = strtolower( $text( $key ) );

			return preg_match( '/^[a-f0-9]{64}$/', $value ) ? $value : '';
		};

		$requires = isset( $kit['requires'] ) && is_array( $kit['requires'] ) ? $kit['requires'] : [];
		$version  = static function ( $key ) use ( $requires ) {
			$value = isset( $requires[ $key ] ) && is_scalar( $requires[ $key ] ) ? (string) $requires[ $key ] : '';

			return preg_match( '/^\d+(\.\d+){0,3}$/', $value ) ? $value : '';
		};

		$plugins = [];

		if ( ! empty( $requires['plugins'] ) && is_array( $requires['plugins'] ) ) {
			foreach ( $requires['plugins'] as $plugin ) {
				if ( ! is_array( $plugin ) || empty( $plugin['slug'] ) || ! is_scalar( $plugin['slug'] ) || ! preg_match( '/^[a-z0-9-]+$/', (string) $plugin['slug'] ) ) {
					continue;
				}

				$plugins[] = [
					'slug' => (string) $plugin['slug'],
					'name' => isset( $plugin['name'] ) && is_scalar( $plugin['name'] ) ? sanitize_text_field( (string) $plugin['name'] ) : (string) $plugin['slug'],
				];
			}
		}

		$pages = [];

		if ( ! empty( $kit['pages'] ) && is_array( $kit['pages'] ) ) {
			foreach ( $kit['pages'] as $page ) {
				if ( is_scalar( $page ) && '' !== (string) $page ) {
					$pages[] = sanitize_text_field( (string) $page );
				}
			}
		}

		$categories = [];

		if ( ! empty( $kit['categories'] ) && is_array( $kit['categories'] ) ) {
			foreach ( $kit['categories'] as $category ) {
				if ( is_scalar( $category ) ) {
					$categories[] = sanitize_key( (string) $category );
				}
			}
		}

		// Search words ("dentist", "plumber"): screen search only.
		$keywords = [];

		if ( ! empty( $kit['keywords'] ) && is_array( $kit['keywords'] ) ) {
			foreach ( array_slice( $kit['keywords'], 0, 50 ) as $keyword ) {
				if ( is_scalar( $keyword ) && '' !== (string) $keyword ) {
					$keywords[] = sanitize_text_field( (string) $keyword );
				}
			}
		}

		return [
			'slug'          => $slug,
			'keywords'      => $keywords,
			'title'         => $text( 'title' ),
			'is_pro'        => ! empty( $kit['is_pro'] ),
			'categories'    => $categories,
			'thumbnail'     => $url( 'thumbnail' ),
			'demo_url'      => $url( 'demo_url' ),
			'zip_url'       => $url( 'zip_url' ),
			'sha256'        => $hash( 'sha256' ),
			'extras_url'    => $url( 'extras_url' ),
			'extras_sha256' => $hash( 'extras_sha256' ),
			'pages'         => $pages,
			'updated'       => $text( 'updated' ),
			'requires' => [
				'core'      => $version( 'core' ),
				'pro'       => $version( 'pro' ),
				'elementor' => $version( 'elementor' ),
				'plugins'   => $plugins,
			],
		];
	}
}
