<?php
/**
 * Starter Sites subsystem entry point.
 *
 * One-click import of a ready website (an Elementor Site Kit zip) from the
 * Sky Addons networks. Required from plugin.php, so Elementor is loaded.
 * Nothing here runs on the frontend: the only hook is `rest_api_init`.
 *
 * @package Sky_Addons
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/class-kits-api.php';
require_once __DIR__ . '/class-requirements.php';
require_once __DIR__ . '/class-session.php';
require_once __DIR__ . '/class-extras.php';
require_once __DIR__ . '/class-importer.php';
require_once __DIR__ . '/class-rest-controller.php';

new \Sky_Addons\Starter_Sites\Rest_Controller();
