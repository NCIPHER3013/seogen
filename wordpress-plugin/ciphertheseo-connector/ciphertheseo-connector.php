<?php
/**
 * Plugin Name: CipherTheSeo Connector
 * Description: เชื่อมเว็บนี้กับ CipherTheSeo เพื่อส่งบทความขึ้นเว็บ ไม่ต้องใช้ Application Passwords
 * Version: 1.0.1
 * Requires at least: 5.5
 * Requires PHP: 7.4
 * License: GPLv2 or later
 */

if (!defined('ABSPATH')) exit;

const CIPHERTHESEO_OPTION = 'ciphertheseo_connection';
const CIPHERTHESEO_APP_HOST = 'cipherseo.fongnot.app';

/* ---------- ยืนยันตัวตนของคำขอจาก CipherTheSeo ---------- */

// ให้ทำได้เฉพาะงานเผยแพร่บทความ: ไม่มีสิทธิ์ลบ แก้ผู้ใช้ ปลั๊กอิน หรือการตั้งค่าเว็บ
function ciphertheseo_route_allowed($method, $route) {
    $rules = array(
        'GET'  => '#^/wp/v2/(posts(/\d+)?|media(/\d+)?|pages|tags|categories|users/me)$#',
        'POST' => '#^/wp/v2/(posts(/\d+)?|media(/\d+)?|tags)$#',
    );
    return isset($rules[$method]) && preg_match($rules[$method], $route) === 1;
}

add_filter('rest_pre_dispatch', function ($result, $server, $request) {
    $key = $request->get_header('x_ciphertheseo_key');
    if ($result !== null || !$key) return $result;

    $connection = get_option(CIPHERTHESEO_OPTION);
    if (empty($connection['hash']) || !hash_equals($connection['hash'], hash('sha256', $key))) {
        return new WP_Error('ciphertheseo_bad_key', 'Invalid connection key.', array('status' => 401));
    }
    if (!ciphertheseo_route_allowed($request->get_method(), $request->get_route())) {
        return new WP_Error('rest_forbidden', 'This connection can only publish content.', array('status' => 403));
    }
    wp_set_current_user((int) $connection['user_id']);
    return $result;
}, 5, 3);

add_action('rest_api_init', function () {
    register_rest_route('ciphertheseo/v1', '/info', array(
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'callback'            => function () {
            return array('admin_url' => admin_url('admin.php?page=ciphertheseo'), 'version' => '1.0.1');
        },
    ));
});

/* ---------- หน้าอนุมัติในหลังบ้าน ---------- */

// ส่งรหัสกลับไปได้เฉพาะ CipherTheSeo (หรือเครื่องตัวเองตอนทดสอบ) ลิงก์หลอกไปเว็บอื่นจึงใช้ไม่ได้
function ciphertheseo_return_url_ok($url) {
    $parts = wp_parse_url($url);
    if (empty($parts['scheme']) || empty($parts['host'])) return false;
    $host = strtolower($parts['host']);
    if ($parts['scheme'] === 'https' && $host === CIPHERTHESEO_APP_HOST) return true;
    return $parts['scheme'] === 'http' && in_array($host, array('localhost', '127.0.0.1', '[::1]'), true);
}

add_action('admin_menu', function () {
    add_menu_page('CipherTheSeo', 'CipherTheSeo', 'manage_options', 'ciphertheseo', 'ciphertheseo_page', 'dashicons-admin-links', 81);
});

add_filter('plugin_action_links_' . plugin_basename(__FILE__), function ($links) {
    array_unshift($links, '<a href="' . esc_url(admin_url('admin.php?page=ciphertheseo')) . '">เชื่อมต่อ</a>');
    return $links;
});

function ciphertheseo_page() {
    if (!current_user_can('manage_options')) return;
    $success = isset($_GET['success_url']) ? esc_url_raw(wp_unslash($_GET['success_url'])) : '';
    $connection = get_option(CIPHERTHESEO_OPTION);

    echo '<div class="wrap"><h1>CipherTheSeo</h1><div class="card" style="max-width:560px">';

    if ($success && ciphertheseo_return_url_ok($success)) {
        $parts = wp_parse_url($success);
        $app = $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');
        echo '<h2>อนุญาตให้ ' . esc_html($app) . ' ส่งบทความมาที่เว็บนี้ไหม</h2>';
        echo '<p><strong>ทำได้:</strong> สร้างและแก้ไขโพสต์ อัปโหลดรูป เลือกหมวดหมู่และแท็ก ในชื่อ ' . esc_html(wp_get_current_user()->display_name) . '</p>';
        echo '<p><strong>ทำไม่ได้:</strong> ลบเนื้อหา จัดการผู้ใช้ ปลั๊กอิน หรือการตั้งค่าเว็บ</p>';
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        wp_nonce_field('ciphertheseo_decide');
        echo '<input type="hidden" name="action" value="ciphertheseo_decide">';
        echo '<input type="hidden" name="success_url" value="' . esc_attr($success) . '">';
        echo '<p><button class="button button-primary button-hero" name="choice" value="approve">อนุญาตและเชื่อมต่อ</button> ';
        echo '<button class="button button-hero" name="choice" value="reject">ยกเลิก</button></p></form>';
    } elseif ($success) {
        echo '<h2>ลิงก์นี้ไม่ได้มาจาก CipherTheSeo</h2><p>ไม่มีการเชื่อมต่อเกิดขึ้น</p>';
    } elseif (!empty($connection['hash'])) {
        echo '<h2>เชื่อมต่อแล้ว</h2>';
        echo '<p>เชื่อมกับ ' . esc_html($connection['app']) . ' เมื่อ ' . esc_html(wp_date('j M Y H:i', (int) $connection['created'])) . '</p>';
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        wp_nonce_field('ciphertheseo_decide');
        echo '<input type="hidden" name="action" value="ciphertheseo_decide">';
        echo '<p><button class="button" name="choice" value="disconnect">ยกเลิกการเชื่อมต่อ</button></p></form>';
    } else {
        echo '<h2>ติดตั้งเรียบร้อย เหลืออีกขั้นเดียว</h2>';
        echo '<p>กลับไปที่ CipherTheSeo เมนู "เว็บไซต์" แล้วกด "เชื่อมต่อ WordPress" อีกครั้ง</p>';
        echo '<p><a class="button button-primary" href="https://' . esc_attr(CIPHERTHESEO_APP_HOST) . '/sites">เปิด CipherTheSeo</a></p>';
    }
    echo '</div></div>';
}

add_action('admin_post_ciphertheseo_decide', function () {
    if (!current_user_can('manage_options')) wp_die('ไม่มีสิทธิ์', 403);
    check_admin_referer('ciphertheseo_decide');
    $choice = isset($_POST['choice']) ? sanitize_key($_POST['choice']) : '';
    $page = admin_url('admin.php?page=ciphertheseo');

    if ($choice === 'disconnect') {
        delete_option(CIPHERTHESEO_OPTION);
        wp_safe_redirect($page);
        exit;
    }

    $success = isset($_POST['success_url']) ? esc_url_raw(wp_unslash($_POST['success_url'])) : '';
    if (!ciphertheseo_return_url_ok($success)) wp_die('ที่อยู่ปลายทางไม่ถูกต้อง', 400);
    if ($choice !== 'approve') {
        wp_redirect($success);
        exit;
    }

    // เก็บแค่ค่า hash รหัสจริงอยู่ที่ CipherTheSeo ฝั่งเดียว เชื่อมใหม่จะทับรหัสเก่า
    $key = 'ctseo_' . wp_generate_password(48, false);
    $user = wp_get_current_user();
    update_option(CIPHERTHESEO_OPTION, array(
        'hash'    => hash('sha256', $key),
        'user_id' => $user->ID,
        'app'     => wp_parse_url($success, PHP_URL_HOST),
        'created' => time(),
    ), false);
    wp_redirect(add_query_arg(array('user_login' => rawurlencode($user->user_login), 'password' => $key), $success));
    exit;
});

register_uninstall_hook(__FILE__, 'ciphertheseo_uninstall');
function ciphertheseo_uninstall() {
    delete_option(CIPHERTHESEO_OPTION);
}
