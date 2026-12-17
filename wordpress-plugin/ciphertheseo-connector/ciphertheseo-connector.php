<?php
/**
 * Plugin Name: CipherTheSeo Connector
 * Description: เชื่อมเว็บนี้กับ CipherTheSeo เพื่อส่งบทความขึ้นเว็บ ไม่ต้องใช้ Application Passwords
 * Version: 1.2.0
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
            return array('admin_url' => admin_url('admin.php?page=ciphertheseo'), 'version' => '1.2.0');
        },
    ));
});

/* ---------- meta SEO ของ Yoast / Rank Math ---------- */

add_action('rest_after_insert_post', function ($post, $request) {
    $meta = $request->get_param('ctseo_meta');
    if (!is_array($meta) || !current_user_can('edit_post', $post->ID)) return;
    $fields = array(
        'description' => array('_yoast_wpseo_metadesc', 'rank_math_description'),
        'keyword'     => array('_yoast_wpseo_focuskw', 'rank_math_focus_keyword'),
    );
    foreach ($fields as $name => $keys) {
        $value = isset($meta[$name]) && is_string($meta[$name]) ? sanitize_text_field($meta[$name]) : '';
        if ($value === '') continue;
        foreach ($keys as $key) {
            // ไม่ทับค่าที่เจ้าของเว็บเขียนเองไว้แล้ว
            if (get_post_meta($post->ID, $key, true) === '') update_post_meta($post->ID, $key, wp_slash($value));
        }
    }
}, 10, 2);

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

// CSS ของหน้านี้หน้าเดียว (ห้ามมีเครื่องหมาย ' ในบล็อกนี้)
function ciphertheseo_styles() {
    echo '<style>
    .ctseo{max-width:880px;margin:20px auto 0}
    .ctseo *{box-sizing:border-box}
    .ctseo-hero{display:flex;gap:18px;align-items:center;flex-wrap:wrap;background:#0C2A1E;color:#fff;border-radius:16px;padding:26px 28px}
    .ctseo-logo{width:52px;height:52px;border-radius:14px;background:#0B8A62;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700}
    .ctseo-hero h1{color:#fff;font-size:22px;margin:0;padding:0}
    .ctseo-hero p{margin:4px 0 0;color:#BFE3D2;font-size:14px}
    .ctseo-pill{margin-left:auto;border-radius:999px;padding:7px 14px;font-weight:600;font-size:13px;background:rgba(255,255,255,.12)}
    .ctseo-pill.on{background:#34D399;color:#06231A}
    .ctseo-card{background:#fff;border:1px solid #E2E8F0;border-radius:14px;padding:24px 28px;margin-top:16px}
    .ctseo-card h2{margin:0 0 14px;font-size:17px}
    .ctseo-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:0 0 18px}
    .ctseo-facts div{background:#F6F8F7;border-radius:10px;padding:12px 14px}
    .ctseo-facts span{display:block;color:#64748B;font-size:12px}
    .ctseo-facts strong{font-size:14px;word-break:break-all}
    .ctseo-rights{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
    .ctseo-rights ul{margin:8px 0 0}
    .ctseo-rights li{margin:0 0 6px;padding-left:22px;position:relative}
    .ctseo-rights li:before{position:absolute;left:0;font-weight:700}
    .ctseo-yes li:before{content:"\2713";color:#0B8A62}
    .ctseo-no li:before{content:"\2715";color:#DC2626}
    .ctseo-steps{margin:0 0 18px 18px}
    .ctseo-steps li{margin-bottom:8px;font-size:14px}
    .ctseo-actions{display:flex;gap:10px;flex-wrap:wrap}
    .ctseo-btn{display:inline-block;border:1px solid #CBD5E1;background:#fff;color:#1E293B;border-radius:9px;padding:10px 18px;font-size:14px;font-weight:600;cursor:pointer;text-decoration:none}
    .ctseo-btn:hover,.ctseo-btn:focus{background:#F1F5F9;color:#1E293B}
    .ctseo-btn.primary{background:#0B8A62;border-color:#0B8A62;color:#fff}
    .ctseo-btn.primary:hover,.ctseo-btn.primary:focus{background:#097552;color:#fff}
    .ctseo-btn.danger{color:#B91C1C;border-color:#FECACA}
    </style>';
}

function ciphertheseo_rights() {
    echo '<div class="ctseo-rights">';
    echo '<div class="ctseo-yes"><strong>ทำได้</strong><ul><li>สร้างและแก้ไขโพสต์</li><li>อัปโหลดรูปเข้าคลังสื่อ</li><li>เลือกหมวดหมู่และแท็ก</li><li>ใส่ meta ให้ Yoast หรือ Rank Math</li></ul></div>';
    echo '<div class="ctseo-no"><strong>ทำไม่ได้</strong><ul><li>ลบเนื้อหา</li><li>จัดการผู้ใช้</li><li>ติดตั้งหรือลบปลั๊กอินและธีม</li><li>เปลี่ยนการตั้งค่าเว็บ</li></ul></div>';
    echo '</div>';
}

function ciphertheseo_form_open() {
    echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
    wp_nonce_field('ciphertheseo_decide');
    echo '<input type="hidden" name="action" value="ciphertheseo_decide">';
}

function ciphertheseo_page() {
    if (!current_user_can('manage_options')) return;
    $success = isset($_GET['success_url']) ? esc_url_raw(wp_unslash($_GET['success_url'])) : '';
    $connection = get_option(CIPHERTHESEO_OPTION);
    $connected = !empty($connection['hash']);
    $app_url = 'https://' . CIPHERTHESEO_APP_HOST;

    ciphertheseo_styles();
    echo '<div class="wrap ctseo">';
    echo '<div class="ctseo-hero"><div class="ctseo-logo">C</div><div><h1>CipherTheSeo</h1><p>เขียนบทความ SEO แล้วส่งขึ้นเว็บนี้ให้เอง</p></div>';
    echo '<span class="ctseo-pill' . ($connected ? ' on' : '') . '">' . ($connected ? 'เชื่อมต่อแล้ว' : 'ยังไม่ได้เชื่อมต่อ') . '</span></div>';
    echo '<hr class="wp-header-end">';

    if ($success && ciphertheseo_return_url_ok($success)) {
        $parts = wp_parse_url($success);
        $app = $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');
        echo '<div class="ctseo-card"><h2>อนุญาตให้ ' . esc_html($app) . ' ส่งบทความมาที่เว็บนี้ไหม</h2>';
        echo '<p>โพสต์จะถูกสร้างในชื่อ <strong>' . esc_html(wp_get_current_user()->display_name) . '</strong></p>';
        ciphertheseo_rights();
        ciphertheseo_form_open();
        echo '<input type="hidden" name="success_url" value="' . esc_attr($success) . '">';
        echo '<p class="ctseo-actions"><button class="ctseo-btn primary" name="choice" value="approve">อนุญาตและเชื่อมต่อ</button>';
        echo '<button class="ctseo-btn" name="choice" value="reject">ยกเลิก</button></p></form></div>';
    } elseif ($success) {
        echo '<div class="ctseo-card"><h2>ลิงก์นี้ไม่ได้มาจาก CipherTheSeo</h2><p>ไม่มีการเชื่อมต่อเกิดขึ้น</p></div>';
    } elseif ($connected) {
        $user = get_userdata((int) $connection['user_id']);
        echo '<div class="ctseo-card"><h2>การเชื่อมต่อ</h2><div class="ctseo-facts">';
        echo '<div><span>เชื่อมกับ</span><strong>' . esc_html($connection['app']) . '</strong></div>';
        echo '<div><span>โพสต์ในชื่อ</span><strong>' . esc_html($user ? $user->display_name : '-') . '</strong></div>';
        echo '<div><span>เชื่อมเมื่อ</span><strong>' . esc_html(wp_date('j M Y H:i', (int) $connection['created'])) . '</strong></div>';
        echo '</div>';
        ciphertheseo_form_open();
        echo '<p class="ctseo-actions"><a class="ctseo-btn primary" href="' . esc_url($app_url . '/articles') . '" target="_blank" rel="noopener">ไปเขียนบทความ</a>';
        echo '<a class="ctseo-btn" href="' . esc_url(admin_url('edit.php')) . '">ดูโพสต์ทั้งหมด</a>';
        echo '<button class="ctseo-btn danger" name="choice" value="disconnect">ยกเลิกการเชื่อมต่อ</button></p></form></div>';
        echo '<div class="ctseo-card"><h2>สิทธิ์ที่ให้ไว้</h2>';
        ciphertheseo_rights();
        echo '</div>';
    } else {
        echo '<div class="ctseo-card"><h2>ติดตั้งเรียบร้อย เหลืออีกขั้นเดียว</h2>';
        echo '<ol class="ctseo-steps"><li>เปิด CipherTheSeo แล้วไปเมนู "เว็บไซต์"</li><li>ใส่ที่อยู่เว็บนี้ แล้วกด "เชื่อมต่อ WordPress"</li><li>กด "อนุญาต" ในหน้าที่เด้งกลับมา</li></ol>';
        echo '<p class="ctseo-actions"><a class="ctseo-btn primary" href="' . esc_url($app_url . '/sites') . '">เปิด CipherTheSeo</a></p></div>';
    }
    echo '</div>';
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
