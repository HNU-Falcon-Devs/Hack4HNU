<?php
/**
 * HNU CTF - Competition Rules API
 * Lists rules for participants and allows administrators to manage them.
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/admin.php';

setupCorsHeaders();
ensureSessionStarted();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? ($method === 'POST' ? 'create' : 'list');
$dbConnected = isDatabaseConnected();
$pdo = getDatabaseConnection();

function getDefaultDemoRules() {
    return [
        ['id' => 1, 'title' => 'Play Fair', 'content' => 'Compete with integrity. Cheating, exploiting the platform itself, or using unauthorized tools against the infrastructure results in disqualification.', 'sort_order' => 1],
        ['id' => 2, 'title' => 'No Flag Sharing', 'content' => 'Flags, solutions, and hints must not be shared with other teams. Collaboration is only allowed between members of the same team.', 'sort_order' => 2],
        ['id' => 3, 'title' => 'No Attacks on Infrastructure', 'content' => 'Do not attack the scoreboard, the CTF platform, other teams, or any server outside the scope of a challenge. Do not perform DoS or brute-force attacks.', 'sort_order' => 3],
        ['id' => 4, 'title' => 'Flag Format', 'content' => 'Unless a challenge says otherwise, flags follow the official event format HNU{...} shown in the challenge description. Submit flags only through the platform.', 'sort_order' => 4],
        ['id' => 5, 'title' => 'No AI Use', 'content' => "Do not use AI tools for hints, analysis, code, or challenge solutions. Anyone caught using AI may be suspended for 30 minutes or for another duration at the admins' discretion.", 'sort_order' => 5],
        ['id' => 6, 'title' => 'Scoring & Ties', 'content' => 'Points are awarded per solved challenge. In case of a tie, the team that reached the score first ranks higher.', 'sort_order' => 6],
        ['id' => 7, 'title' => 'Report Issues', 'content' => 'If you encounter a system error or cannot submit a flag, report it to an administrator immediately. Report bugs or unintended solutions instead of abusing them.', 'sort_order' => 7],
    ];
}

function &getDemoRulesStore() {
    if (!isset($_SESSION['demo_rules']) || !is_array($_SESSION['demo_rules'])) {
        $_SESSION['demo_rules'] = getDefaultDemoRules();
    }
    return $_SESSION['demo_rules'];
}

switch ($action) {
    case 'list':
        if ($dbConnected && $pdo) {
            $stmt = $pdo->query("
                SELECT id, title, content, sort_order
                FROM competition_rules
                ORDER BY sort_order ASC, id ASC
            ");
            $rules = $stmt->fetchAll();
            foreach ($rules as &$rule) {
                $rule['id'] = (int)$rule['id'];
                $rule['sort_order'] = (int)$rule['sort_order'];
            }
            sendJsonResponse(['status' => 'success', 'rules' => $rules]);
        }

        $rules = getDemoRulesStore();
        usort($rules, function ($a, $b) {
            return ((int)$a['sort_order'] <=> (int)$b['sort_order'])
                ?: ((int)$a['id'] <=> (int)$b['id']);
        });
        sendJsonResponse(['status' => 'success', 'is_demo' => true, 'rules' => array_values($rules)]);
        break;

    case 'create':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
        $title = trim($input['title'] ?? '');
        $content = trim($input['content'] ?? '');

        if ($title === '' || $content === '') {
            sendJsonResponse(['status' => 'error', 'message' => 'Rule title and content are required.'], 400);
        }

        if ($dbConnected && $pdo) {
            $stmt = $pdo->query('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM competition_rules');
            $sortOrder = (int)$stmt->fetchColumn();
            $stmt = $pdo->prepare('INSERT INTO competition_rules (title, content, sort_order) VALUES (?, ?, ?)');
            $stmt->execute([$title, $content, $sortOrder]);
        } else {
            $store = &getDemoRulesStore();
            $maxId = 0;
            $maxOrder = 0;
            foreach ($store as $rule) {
                $maxId = max($maxId, (int)$rule['id']);
                $maxOrder = max($maxOrder, (int)$rule['sort_order']);
            }
            $store[] = ['id' => $maxId + 1, 'title' => $title, 'content' => $content, 'sort_order' => $maxOrder + 1];
        }

        sendJsonResponse(['status' => 'success', 'message' => 'Rule created successfully.']);
        break;

    case 'update':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
        $id = (int)($input['id'] ?? 0);
        $title = trim($input['title'] ?? '');
        $content = trim($input['content'] ?? '');

        if ($id < 1 || $title === '' || $content === '') {
            sendJsonResponse(['status' => 'error', 'message' => 'Rule ID, title, and content are required.'], 400);
        }

        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare('UPDATE competition_rules SET title = ?, content = ? WHERE id = ?');
            $stmt->execute([$title, $content, $id]);
        } else {
            $store = &getDemoRulesStore();
            foreach ($store as &$rule) {
                if ((int)$rule['id'] === $id) {
                    $rule['title'] = $title;
                    $rule['content'] = $content;
                    break;
                }
            }
        }

        sendJsonResponse(['status' => 'success', 'message' => 'Rule updated successfully.']);
        break;

    case 'delete':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
        $id = (int)($input['id'] ?? 0);

        if ($id < 1) {
            sendJsonResponse(['status' => 'error', 'message' => 'Rule ID is required.'], 400);
        }

        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare('DELETE FROM competition_rules WHERE id = ?');
            $stmt->execute([$id]);
        } else {
            $store = &getDemoRulesStore();
            $store = array_values(array_filter($store, function ($rule) use ($id) {
                return (int)$rule['id'] !== $id;
            }));
        }

        sendJsonResponse(['status' => 'success', 'message' => 'Rule deleted successfully.']);
        break;

    default:
        sendJsonResponse(['status' => 'error', 'message' => 'Unknown action'], 400);
}
