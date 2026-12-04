<?php
/**
 * HNU CTF - Announcements API Endpoint
 * Handles publishing, editing, listing, and managing competition announcements.
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';
require_once __DIR__ . '/../middleware/admin.php';

setupCorsHeaders();
ensureSessionStarted();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? ($method === 'POST' ? 'create' : 'list');
$dbConnected = isDatabaseConnected();
$pdo = getDatabaseConnection();

function getDefaultDemoAnnouncements() {
    return [
        [
            'id' => 1,
            'title' => 'Welcome to HNU CTF 2026',
            'content' => 'Welcome participants to Holy Name University Cyber Security Challenge Platform! The competition is live. Flags format: HNU{flag}.',
            'category' => 'Competition',
            'is_pinned' => 1,
            'created_at' => date('Y-m-d H:i:s', time() - 86400),
            'author' => 'admin'
        ],
        [
            'id' => 2,
            'title' => 'Brute-Force & Automated Scanning Notice',
            'content' => 'Automated brute-forcing of flags will trigger SOC alerts and IP rate-limiting. Analyze challenges methodically.',
            'category' => 'Rules & Reminders',
            'is_pinned' => 1,
            'created_at' => date('Y-m-d H:i:s', time() - 43200),
            'author' => 'admin'
        ],
        [
            'id' => 3,
            'title' => 'HNU CTF Challenges Released',
            'content' => 'All challenges are now available. Investigate files and submit your flags!',
            'category' => 'Challenge Release',
            'is_pinned' => 0,
            'created_at' => date('Y-m-d H:i:s', time() - 21600),
            'author' => 'admin'
        ]
    ];
}

function &getDemoAnnouncementsStore() {
    if (!isset($_SESSION['demo_announcements']) || !is_array($_SESSION['demo_announcements'])) {
        $_SESSION['demo_announcements'] = getDefaultDemoAnnouncements();
    }
    return $_SESSION['demo_announcements'];
}

switch ($action) {
    case 'list':
        if ($dbConnected && $pdo) {
            $stmt = $pdo->query("
                SELECT a.id, a.title, a.content, a.category, a.is_pinned, a.created_at, u.username as author
                FROM announcements a
                JOIN users u ON a.author_id = u.id
                ORDER BY a.is_pinned DESC, a.created_at DESC
            ");
            $announcements = $stmt->fetchAll();
            foreach ($announcements as &$a) {
                $a['id'] = (int)$a['id'];
                $a['is_pinned'] = (bool)$a['is_pinned'];
            }
            sendJsonResponse(['status' => 'success', 'announcements' => $announcements]);
        } else {
            $list = getDemoAnnouncementsStore();
            usort($list, function ($a, $b) {
                $pinDiff = ((int)!empty($b['is_pinned'])) - ((int)!empty($a['is_pinned']));
                if ($pinDiff !== 0) return $pinDiff;
                return strcmp($b['created_at'] ?? '', $a['created_at'] ?? '');
            });
            foreach ($list as &$a) {
                $a['id'] = (int)$a['id'];
                $a['is_pinned'] = (bool)$a['is_pinned'];
            }
            sendJsonResponse([
                'status' => 'success',
                'is_demo' => true,
                'announcements' => array_values($list)
            ]);
        }
        break;

    case 'create':
        $admin = requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
        $title = trim($input['title'] ?? '');
        $content = trim($input['content'] ?? '');
        $category = trim($input['category'] ?? 'Competition');
        $isPinned = !empty($input['is_pinned']) ? 1 : 0;

        if (empty($title) || empty($content)) {
            sendJsonResponse(['status' => 'error', 'message' => 'Title and content are required.'], 400);
        }

        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("
                INSERT INTO announcements (title, content, category, author_id, is_pinned, created_at)
                VALUES (?, ?, ?, ?, ?, NOW())
            ");
            $stmt->execute([$title, $content, $category, $admin['id'], $isPinned]);
            sendJsonResponse(['status' => 'success', 'message' => 'Announcement published successfully']);
        } else {
            $store = &getDemoAnnouncementsStore();
            $maxId = 0;
            foreach ($store as $item) {
                if ((int)$item['id'] > $maxId) $maxId = (int)$item['id'];
            }
            array_unshift($store, [
                'id' => $maxId + 1,
                'title' => $title,
                'content' => $content,
                'category' => $category,
                'is_pinned' => (bool)$isPinned,
                'created_at' => date('Y-m-d H:i:s'),
                'author' => $admin['username'] ?? 'admin'
            ]);
            sendJsonResponse(['status' => 'success', 'message' => 'Announcement published successfully']);
        }
        break;

    case 'update':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
        $id = (int)($input['id'] ?? 0);
        $title = trim($input['title'] ?? '');
        $content = trim($input['content'] ?? '');
        $category = trim($input['category'] ?? 'Competition');
        $isPinned = !empty($input['is_pinned']) ? 1 : 0;

        if (!$id || empty($title) || empty($content)) {
            sendJsonResponse(['status' => 'error', 'message' => 'Announcement ID, title, and content are required.'], 400);
        }

        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("
                UPDATE announcements
                SET title = ?, content = ?, category = ?, is_pinned = ?
                WHERE id = ?
            ");
            $stmt->execute([$title, $content, $category, $isPinned, $id]);
            sendJsonResponse(['status' => 'success', 'message' => 'Announcement updated successfully']);
        } else {
            $store = &getDemoAnnouncementsStore();
            foreach ($store as &$item) {
                if ((int)$item['id'] === $id) {
                    $item['title'] = $title;
                    $item['content'] = $content;
                    $item['category'] = $category;
                    $item['is_pinned'] = (bool)$isPinned;
                    break;
                }
            }
            sendJsonResponse(['status' => 'success', 'message' => 'Announcement updated successfully']);
        }
        break;

    case 'delete':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
        $id = (int)($input['id'] ?? 0);

        if (!$id) {
            sendJsonResponse(['status' => 'error', 'message' => 'Announcement ID required'], 400);
        }

        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("DELETE FROM announcements WHERE id = ?");
            $stmt->execute([$id]);
            sendJsonResponse(['status' => 'success', 'message' => 'Announcement deleted']);
        } else {
            $store = &getDemoAnnouncementsStore();
            $store = array_values(array_filter($store, fn($item) => (int)$item['id'] !== $id));
            sendJsonResponse(['status' => 'success', 'message' => 'Announcement deleted']);
        }
        break;

    default:
        sendJsonResponse(['status' => 'error', 'message' => 'Unknown action'], 400);
}
