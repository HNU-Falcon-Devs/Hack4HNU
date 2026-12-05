<?php
/**
 * HNU CTF - Challenges API Endpoint
 * Handles challenge browsing, category filtering, solver stats,
 * file/zip attachment uploads, optional preview photos, IP instance launching,
 * and administrative challenge management.
 * Never exposes correct flags in public participant queries.
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';
require_once __DIR__ . '/../middleware/admin.php';
require_once __DIR__ . '/../includes/upload_handler.php';

setupCorsHeaders();
ensureSessionStarted();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? 'list';
$dbConnected = isDatabaseConnected();
$pdo = getDatabaseConnection();
$currentUser = getOptionalAuth();

function getManifestPath() {
    return __DIR__ . '/../../storage/challenges_data.json';
}

function getFallbackChallenges() {
    $manifestPath = getManifestPath();
    if (file_exists($manifestPath)) {
        $data = json_decode(file_get_contents($manifestPath), true);
        return is_array($data) ? $data : [];
    }
    return [];
}

function saveFallbackChallenges($list) {
    $manifestPath = getManifestPath();
    $dir = dirname($manifestPath);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    @file_put_contents($manifestPath, json_encode(array_values($list), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
}

function ensureCategoryVarchar($pdo) {
    static $checked = false;
    if ($checked || !$pdo) return;
    $checked = true;
    try {
        $stmt = $pdo->query("SHOW COLUMNS FROM challenges LIKE 'category'");
        $col = $stmt->fetch();
        if ($col && stripos($col['Type'] ?? '', 'enum') !== false) {
            $pdo->exec("ALTER TABLE challenges MODIFY COLUMN category VARCHAR(100) NOT NULL DEFAULT 'Miscellaneous'");
        }
    } catch (Exception $e) {
        // Ignore if permissions don't allow alter
    }
}

function ensureAuthorColumn($pdo) {
    static $checked = false;
    if ($checked || !$pdo) return;
    $checked = true;
    try {
        $stmt = $pdo->query("SHOW COLUMNS FROM challenges LIKE 'author'");
        if (!$stmt->fetch()) {
            $pdo->exec("ALTER TABLE challenges ADD COLUMN author VARCHAR(100) NULL DEFAULT 'Hack4HNU' AFTER category");
        }
    } catch (Exception $e) {
        // Ignore if permissions don't allow alter
    }
}

function isUploadedPreviewPhoto($imagePath) {
    if (empty($imagePath)) return false;
    $base = basename($imagePath);
    // Do not auto-show legacy CTFd reference screenshots unless explicitly uploaded via preview_
    if (strpos($base, 'Challenge.png') !== false) {
        return false;
    }
    $full = __DIR__ . '/../../storage/challenges/' . ltrim($imagePath, '/');
    return file_exists($full) && is_file($full);
}

function getInstanceOwnerKey($user) {
    if (!$user) return 'guest';
    if (!empty($user['team_id'])) return 'team_' . (int)$user['team_id'];
    return 'user_' . (int)$user['id'];
}

function getActiveInstanceForChallenge($user, $challengeId) {
    $ownerKey = getInstanceOwnerKey($user);
    $inst = $_SESSION['launched_instances'][$ownerKey][$challengeId] ?? null;
    if (!$inst) return null;
    if (isset($inst['expires_at']) && $inst['expires_at'] <= time()) {
        unset($_SESSION['launched_instances'][$ownerKey][$challengeId]);
        return null;
    }
    $inst['remaining_seconds'] = max(0, ($inst['expires_at'] ?? time()) - time());
    return $inst;
}

switch ($action) {
    case 'list':
        $category = $_GET['category'] ?? null;
        $difficulty = $_GET['difficulty'] ?? null;
        $search = trim($_GET['search'] ?? '');
        $statusFilter = $_GET['status'] ?? null;

        if ($dbConnected && $pdo) {
            ensureAuthorColumn($pdo);
            $isAdmin = ($currentUser && $currentUser['role'] === 'admin');

            if ($currentUser && !empty($currentUser['team_id'])) {
                $teamId = (int)$currentUser['team_id'];
                $solveSql = "
                    (SELECT COUNT(*) FROM solves s2 JOIN users u2 ON s2.user_id = u2.id WHERE s2.challenge_id = c.id AND u2.team_id = {$teamId}) as is_solved,
                    (SELECT u3.username FROM solves s3 JOIN users u3 ON s3.user_id = u3.id WHERE s3.challenge_id = c.id AND u3.team_id = {$teamId} ORDER BY s3.solved_at ASC LIMIT 1) as solved_by_username
                ";
            } elseif ($currentUser) {
                $uid = (int)$currentUser['id'];
                $solveSql = "
                    (SELECT COUNT(*) FROM solves s2 WHERE s2.challenge_id = c.id AND s2.user_id = {$uid}) as is_solved,
                    (SELECT u3.username FROM solves s3 JOIN users u3 ON s3.user_id = u3.id WHERE s3.challenge_id = c.id AND s3.user_id = {$uid} LIMIT 1) as solved_by_username
                ";
            } else {
                $solveSql = "0 as is_solved, NULL as solved_by_username";
            }

            $sql = "
                SELECT 
                    c.id, c.slug, c.title, c.category, c.author, c.difficulty, c.points, 
                    c.description, c.target_info, c.is_enabled, c.image_path, c.created_at,
                    " . ($isAdmin ? "c.correct_flag," : "") . "
                    (SELECT COUNT(*) FROM solves s WHERE s.challenge_id = c.id) as solve_count,
                    {$solveSql}
                FROM challenges c
                WHERE 1=1
            ";

            $params = [];

            if (!$isAdmin) {
                $sql .= " AND c.is_enabled = 1";
            }

            if (!empty($category) && $category !== 'All') {
                $sql .= " AND c.category = ?";
                $params[] = $category;
            }

            if (!empty($difficulty) && $difficulty !== 'All') {
                $sql .= " AND c.difficulty = ?";
                $params[] = $difficulty;
            }

            if (!empty($search)) {
                $sql .= " AND (c.title LIKE ? OR c.description LIKE ?)";
                $params[] = "%$search%";
                $params[] = "%$search%";
            }

            $sql .= " ORDER BY c.category ASC, c.points ASC, c.id ASC";

            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $challenges = $stmt->fetchAll();

            $attachStmt = $pdo->query("SELECT id, challenge_id, filename, file_size, mime_type FROM challenge_attachments");
            $attachmentsByChallenge = [];
            while ($att = $attachStmt->fetch()) {
                $attachmentsByChallenge[$att['challenge_id']][] = [
                    'id' => (int)$att['id'],
                    'filename' => $att['filename'],
                    'file_size' => (int)$att['file_size'],
                    'mime_type' => $att['mime_type']
                ];
            }

            $output = [];
            foreach ($challenges as $ch) {
                $ch['id'] = (int)$ch['id'];
                $ch['points'] = (int)$ch['points'];
                $ch['is_enabled'] = (bool)$ch['is_enabled'];
                $isSolved = ((int)$ch['is_solved']) > 0;
                $ch['is_solved'] = $isSolved;
                $ch['solved_by_team'] = $isSolved;
                $solver = $ch['solved_by_username'] ?? null;
                $ch['solved_by_username'] = $solver;
                $ch['solved_by_teammate'] = ($isSolved && $currentUser && $solver && $solver !== $currentUser['username']);
                $ch['solve_count'] = $isAdmin ? (int)$ch['solve_count'] : null;
                $ch['attachments'] = $attachmentsByChallenge[$ch['id']] ?? [];
                $ch['has_photo'] = isUploadedPreviewPhoto($ch['image_path'] ?? '');
                $ch['active_instance'] = getActiveInstanceForChallenge($currentUser, $ch['id']);

                if ($statusFilter === 'solved' && !$ch['is_solved']) continue;
                if ($statusFilter === 'unsolved' && $ch['is_solved']) continue;

                $output[] = $ch;
            }

            sendJsonResponse([
                'status' => 'success',
                'db_connected' => true,
                'count' => count($output),
                'challenges' => $output
            ]);
        } else {
            $fallback = getFallbackChallenges();
            $teamKey = 'team_' . ($currentUser['team_id'] ?? 'solo_' . ($currentUser['id'] ?? 'guest'));
            $demoTeamSolves = $_SESSION['demo_team_solves'][$teamKey] ?? [];
            $legacySolves = $_SESSION['demo_solves'] ?? [];
            $isAdmin = ($currentUser && $currentUser['role'] === 'admin');

            $filtered = [];
            foreach ($fallback as $ch) {
                if (!$isAdmin && empty($ch['is_enabled'])) continue;
                if (!empty($category) && $category !== 'All' && strcasecmp($ch['category'], $category) !== 0) continue;
                if (!empty($difficulty) && $difficulty !== 'All' && strcasecmp($ch['difficulty'], $difficulty) !== 0) continue;
                if (!empty($search) && stripos($ch['title'], $search) === false && stripos($ch['description'], $search) === false) continue;

                $isSolved = isset($demoTeamSolves[$ch['slug']]) || in_array($ch['slug'], $legacySolves);
                $solver = isset($demoTeamSolves[$ch['slug']]) ? $demoTeamSolves[$ch['slug']]['solver'] : ($currentUser['username'] ?? 'cyberspartan');

                $ch['is_solved'] = $isSolved;
                $ch['solved_by_team'] = $isSolved;
                $ch['solved_by_username'] = $isSolved ? $solver : null;
                $ch['solved_by_teammate'] = ($isSolved && $currentUser && $solver !== $currentUser['username']);
                $ch['has_photo'] = isUploadedPreviewPhoto($ch['image_path'] ?? '');
                $ch['active_instance'] = getActiveInstanceForChallenge($currentUser, (int)$ch['id']);
                if (!isset($ch['attachments']) || !is_array($ch['attachments'])) {
                    $ch['attachments'] = [];
                }

                if ($statusFilter === 'solved' && !$ch['is_solved']) continue;
                if ($statusFilter === 'unsolved' && $ch['is_solved']) continue;

                if (!$isAdmin) {
                    unset($ch['correct_flag']);
                    unset($ch['solve_count']);
                }

                $filtered[] = $ch;
            }

            sendJsonResponse([
                'status' => 'success',
                'db_connected' => false,
                'is_demo' => true,
                'count' => count($filtered),
                'challenges' => $filtered
            ]);
        }
        break;

    case 'solvers':
        requireAdmin();
        $challengeId = (int)($_GET['id'] ?? 0);
        if (!$challengeId) {
            sendJsonResponse(['status' => 'error', 'message' => 'Challenge ID is required'], 400);
        }

        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("
                SELECT u.id, u.username, s.points, s.solved_at
                FROM solves s
                JOIN users u ON s.user_id = u.id
                WHERE s.challenge_id = ?
                ORDER BY s.solved_at ASC
            ");
            $stmt->execute([$challengeId]);
            $solvers = $stmt->fetchAll();

            sendJsonResponse([
                'status' => 'success',
                'challenge_id' => $challengeId,
                'solvers' => $solvers
            ]);
        } else {
            sendJsonResponse([
                'status' => 'success',
                'challenge_id' => $challengeId,
                'solvers' => [
                    ['id' => 2, 'username' => 'cyberspartan', 'points' => 100, 'solved_at' => date('Y-m-d H:i:s', time() - 3600)]
                ]
            ]);
        }
        break;

    case 'update':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
        $challengeId = (int)($input['id'] ?? 0);

        if (!$challengeId) {
            sendJsonResponse(['status' => 'error', 'message' => 'Challenge ID required'], 400);
        }

        if ($dbConnected && $pdo) {
            ensureCategoryVarchar($pdo);
            ensureAuthorColumn($pdo);
            $stmt = $pdo->prepare("
                UPDATE challenges SET
                    title = ?,
                    category = ?,
                    author = ?,
                    difficulty = ?,
                    points = ?,
                    description = ?,
                    target_info = ?,
                    correct_flag = ?,
                    is_enabled = ?
                WHERE id = ?
            ");
            $stmt->execute([
                $input['title'],
                $input['category'],
                trim($input['author'] ?? ''),
                $input['difficulty'],
                (int)$input['points'],
                $input['description'],
                $input['target_info'] ?? '',
                $input['correct_flag'],
                isset($input['is_enabled']) ? (int)$input['is_enabled'] : 1,
                $challengeId
            ]);

            sendJsonResponse(['status' => 'success', 'message' => 'Challenge updated successfully']);
        } else {
            $list = getFallbackChallenges();
            $updated = false;
            foreach ($list as &$item) {
                if ((int)$item['id'] === $challengeId) {
                    $item['title'] = $input['title'] ?? $item['title'];
                    $item['category'] = $input['category'] ?? $item['category'];
                    $item['author'] = trim($input['author'] ?? ($item['author'] ?? ''));
                    $item['difficulty'] = $input['difficulty'] ?? $item['difficulty'];
                    $item['points'] = (int)($input['points'] ?? $item['points']);
                    $item['description'] = $input['description'] ?? $item['description'];
                    $item['target_info'] = $input['target_info'] ?? '';
                    $item['correct_flag'] = $input['correct_flag'] ?? $item['correct_flag'];
                    $item['is_enabled'] = isset($input['is_enabled']) ? (bool)$input['is_enabled'] : true;
                    $updated = true;
                    break;
                }
            }
            if ($updated) {
                saveFallbackChallenges($list);
            }
            sendJsonResponse(['status' => 'success', 'message' => 'Challenge updated successfully']);
        }
        break;

    case 'toggle':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
        $challengeId = (int)($input['id'] ?? 0);

        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("UPDATE challenges SET is_enabled = NOT is_enabled WHERE id = ?");
            $stmt->execute([$challengeId]);
            sendJsonResponse(['status' => 'success', 'message' => 'Challenge status toggled']);
        } else {
            $list = getFallbackChallenges();
            foreach ($list as &$item) {
                if ((int)$item['id'] === $challengeId) {
                    $item['is_enabled'] = empty($item['is_enabled']);
                    break;
                }
            }
            saveFallbackChallenges($list);
            sendJsonResponse(['status' => 'success', 'message' => 'Challenge status toggled']);
        }
        break;

    case 'create':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        if (empty($input['title']) || empty($input['correct_flag'])) {
            sendJsonResponse(['status' => 'error', 'message' => 'Title and correct flag are required'], 400);
        }
        $slug = trim(strtolower(preg_replace('/[^a-z0-9]+/i', '-', $input['title'])), '-') . '-' . time();

        if ($dbConnected && $pdo) {
            ensureCategoryVarchar($pdo);
            ensureAuthorColumn($pdo);
            $stmt = $pdo->prepare("
                INSERT INTO challenges (title, slug, category, author, difficulty, points, description, target_info, correct_flag, is_enabled, image_path, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NOW())
            ");
            $stmt->execute([
                $input['title'],
                $slug,
                $input['category'] ?? 'Miscellaneous',
                trim($input['author'] ?? '') ?: 'Hack4HNU',
                $input['difficulty'] ?? 'Easy',
                (int)($input['points'] ?? 100),
                $input['description'] ?? '',
                $input['target_info'] ?? '',
                $input['correct_flag'],
                isset($input['is_enabled']) ? (int)$input['is_enabled'] : 1,
            ]);
            sendJsonResponse([
                'status' => 'success',
                'message' => 'Challenge created',
                'id' => (int)$pdo->lastInsertId(),
                'slug' => $slug
            ]);
        } else {
            $list = getFallbackChallenges();
            $maxId = 0;
            foreach ($list as $item) {
                if ((int)$item['id'] > $maxId) $maxId = (int)$item['id'];
            }
            $newId = $maxId + 1;
            $list[] = [
                'id' => $newId,
                'slug' => $slug,
                'title' => $input['title'],
                'category' => $input['category'] ?? 'Miscellaneous',
                'author' => trim($input['author'] ?? '') ?: 'Hack4HNU',
                'difficulty' => $input['difficulty'] ?? 'Easy',
                'points' => (int)($input['points'] ?? 100),
                'description' => $input['description'] ?? '',
                'target_info' => $input['target_info'] ?? '',
                'correct_flag' => $input['correct_flag'],
                'is_enabled' => isset($input['is_enabled']) ? (bool)$input['is_enabled'] : true,
                'image_path' => null,
                'solve_count' => 0,
                'attachments' => []
            ];
            saveFallbackChallenges($list);
            sendJsonResponse([
                'status' => 'success',
                'message' => 'Challenge created',
                'id' => $newId,
                'slug' => $slug
            ]);
        }
        break;

    case 'delete':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $challengeId = (int)($input['id'] ?? 0);
        if (!$challengeId) {
            sendJsonResponse(['status' => 'error', 'message' => 'Challenge ID required'], 400);
        }
        if ($dbConnected && $pdo) {
            $pdo->prepare("DELETE FROM solves WHERE challenge_id = ?")->execute([$challengeId]);
            $pdo->prepare("DELETE FROM challenge_attachments WHERE challenge_id = ?")->execute([$challengeId]);
            $pdo->prepare("DELETE FROM challenges WHERE id = ?")->execute([$challengeId]);
            sendJsonResponse(['status' => 'success', 'message' => 'Challenge deleted']);
        } else {
            $list = getFallbackChallenges();
            $list = array_values(array_filter($list, fn($item) => (int)$item['id'] !== $challengeId));
            saveFallbackChallenges($list);
            sendJsonResponse(['status' => 'success', 'message' => 'Challenge deleted']);
        }
        break;

    case 'upload_attachment':
        requireAdmin();
        $challengeId = (int)($_POST['challenge_id'] ?? $_GET['challenge_id'] ?? 0);
        if (!$challengeId) {
            sendJsonResponse(['status' => 'error', 'message' => 'Challenge ID is required'], 400);
        }

        $slug = null;
        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("SELECT slug FROM challenges WHERE id = ? LIMIT 1");
            $stmt->execute([$challengeId]);
            $slug = $stmt->fetchColumn();
        } else {
            $list = getFallbackChallenges();
            foreach ($list as $item) {
                if ((int)$item['id'] === $challengeId) {
                    $slug = $item['slug'];
                    break;
                }
            }
        }

        if (!$slug) {
            sendJsonResponse(['status' => 'error', 'message' => 'Challenge not found'], 404);
        }

        // Normalize single or multi-file uploads
        $uploadedFiles = [];
        if (!empty($_FILES['files']) && is_array($_FILES['files']['name'])) {
            $count = count($_FILES['files']['name']);
            for ($i = 0; $i < $count; $i++) {
                $uploadedFiles[] = [
                    'name' => $_FILES['files']['name'][$i],
                    'type' => $_FILES['files']['type'][$i],
                    'tmp_name' => $_FILES['files']['tmp_name'][$i],
                    'error' => $_FILES['files']['error'][$i],
                    'size' => $_FILES['files']['size'][$i],
                ];
            }
        } elseif (!empty($_FILES['file'])) {
            $uploadedFiles[] = $_FILES['file'];
        }

        if (empty($uploadedFiles)) {
            sendJsonResponse(['status' => 'error', 'message' => 'No files received'], 400);
        }

        $results = [];
        $errors = [];
        foreach ($uploadedFiles as $f) {
            $res = handleAttachmentUpload($challengeId, $slug, $f);
            if ($res['status'] === 'success') {
                $results[] = $res;
            } else {
                $errors[] = $res['message'];
            }
        }

        if (!$dbConnected && !empty($results)) {
            $list = getFallbackChallenges();
            foreach ($list as &$item) {
                if ((int)$item['id'] === $challengeId) {
                    if (!isset($item['attachments']) || !is_array($item['attachments'])) {
                        $item['attachments'] = [];
                    }
                    foreach ($results as $r) {
                        // Replace if same filename exists
                        $item['attachments'] = array_values(array_filter(
                            $item['attachments'],
                            fn($a) => $a['filename'] !== $r['filename']
                        ));
                        $item['attachments'][] = [
                            'id' => null,
                            'filename' => $r['filename'],
                            'file_size' => $r['file_size'],
                            'mime_type' => $r['mime_type']
                        ];
                    }
                    break;
                }
            }
            saveFallbackChallenges($list);
        }

        if (empty($results) && !empty($errors)) {
            sendJsonResponse(['status' => 'error', 'message' => implode('; ', $errors)], 400);
        }

        sendJsonResponse([
            'status' => 'success',
            'uploaded' => $results,
            'warnings' => $errors
        ]);
        break;

    case 'delete_attachment':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $challengeId = (int)($input['challenge_id'] ?? 0);
        $attachmentId = (int)($input['attachment_id'] ?? 0);
        $filename = basename((string)($input['filename'] ?? ''));

        if (!$challengeId || !$filename) {
            sendJsonResponse(['status' => 'error', 'message' => 'Challenge ID and filename required'], 400);
        }

        $slug = null;
        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("SELECT slug FROM challenges WHERE id = ? LIMIT 1");
            $stmt->execute([$challengeId]);
            $slug = $stmt->fetchColumn();

            if ($attachmentId) {
                $pdo->prepare("DELETE FROM challenge_attachments WHERE id = ? AND challenge_id = ?")->execute([$attachmentId, $challengeId]);
            } else {
                $pdo->prepare("DELETE FROM challenge_attachments WHERE challenge_id = ? AND filename = ?")->execute([$challengeId, $filename]);
            }
        } else {
            $list = getFallbackChallenges();
            foreach ($list as &$item) {
                if ((int)$item['id'] === $challengeId) {
                    $slug = $item['slug'];
                    $item['attachments'] = array_values(array_filter(
                        $item['attachments'] ?? [],
                        fn($a) => $a['filename'] !== $filename
                    ));
                    break;
                }
            }
            saveFallbackChallenges($list);
        }

        if ($slug) {
            $cleanSlug = sanitizeSlugForPath($slug);
            $path = __DIR__ . '/../../storage/challenges/' . $cleanSlug . '/attachments/' . $filename;
            if (file_exists($path)) {
                @unlink($path);
            }
        }

        sendJsonResponse(['status' => 'success', 'message' => 'Attachment removed']);
        break;

    case 'upload_photo':
        requireAdmin();
        $challengeId = (int)($_POST['challenge_id'] ?? $_GET['challenge_id'] ?? 0);
        if (!$challengeId || empty($_FILES['photo'])) {
            sendJsonResponse(['status' => 'error', 'message' => 'Challenge ID and photo file are required'], 400);
        }

        $slug = null;
        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("SELECT slug FROM challenges WHERE id = ? LIMIT 1");
            $stmt->execute([$challengeId]);
            $slug = $stmt->fetchColumn();
        } else {
            $list = getFallbackChallenges();
            foreach ($list as $item) {
                if ((int)$item['id'] === $challengeId) {
                    $slug = $item['slug'];
                    break;
                }
            }
        }

        if (!$slug) {
            sendJsonResponse(['status' => 'error', 'message' => 'Challenge not found'], 404);
        }

        $res = handlePhotoUpload($challengeId, $slug, $_FILES['photo']);
        if ($res['status'] !== 'success') {
            sendJsonResponse($res, 400);
        }

        if (!$dbConnected) {
            $list = getFallbackChallenges();
            foreach ($list as &$item) {
                if ((int)$item['id'] === $challengeId) {
                    $item['image_path'] = $res['image_path'];
                    break;
                }
            }
            saveFallbackChallenges($list);
        }

        sendJsonResponse($res);
        break;

    case 'remove_photo':
        requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $challengeId = (int)($input['challenge_id'] ?? 0);
        if (!$challengeId) {
            sendJsonResponse(['status' => 'error', 'message' => 'Challenge ID required'], 400);
        }

        $slug = null;
        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("SELECT slug FROM challenges WHERE id = ? LIMIT 1");
            $stmt->execute([$challengeId]);
            $slug = $stmt->fetchColumn();
            $pdo->prepare("UPDATE challenges SET image_path = NULL WHERE id = ?")->execute([$challengeId]);
        } else {
            $list = getFallbackChallenges();
            foreach ($list as &$item) {
                if ((int)$item['id'] === $challengeId) {
                    $slug = $item['slug'];
                    $item['image_path'] = null;
                    break;
                }
            }
            saveFallbackChallenges($list);
        }

        if ($slug) {
            $cleanSlug = sanitizeSlugForPath($slug);
            $dir = __DIR__ . '/../../storage/challenges/' . $cleanSlug . '/';
            foreach (glob($dir . 'preview_*.*') ?: [] as $old) {
                @unlink($old);
            }
        }

        sendJsonResponse(['status' => 'success', 'message' => 'Preview photo removed']);
        break;

    case 'launch':
        $user = requireAuth();
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $challengeId = (int)($input['challenge_id'] ?? 0);

        if (!$challengeId) {
            sendJsonResponse(['status' => 'error', 'message' => 'Challenge ID required'], 400);
        }

        $targetInfo = '';
        $title = '';
        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("SELECT id, title, target_info, is_enabled FROM challenges WHERE id = ? LIMIT 1");
            $stmt->execute([$challengeId]);
            $ch = $stmt->fetch();
            if (!$ch || (!$ch['is_enabled'] && $user['role'] !== 'admin')) {
                sendJsonResponse(['status' => 'error', 'message' => 'Challenge unavailable'], 404);
            }
            $targetInfo = trim((string)($ch['target_info'] ?? ''));
            $title = $ch['title'];
        } else {
            $list = getFallbackChallenges();
            foreach ($list as $item) {
                if ((int)$item['id'] === $challengeId) {
                    $targetInfo = trim((string)($item['target_info'] ?? ''));
                    $title = $item['title'];
                    break;
                }
            }
        }

        if (empty($targetInfo)) {
            sendJsonResponse(['status' => 'error', 'message' => 'No target IP/host configured for this challenge'], 400);
        }

        // Normalize display address and optional HTTP URL
        $cleanTarget = preg_replace('/^(Target IP:|Target:|Domain:)\s*/i', '', $targetInfo);
        $launchUrl = null;
        if (preg_match('#^https?://#i', $cleanTarget)) {
            $launchUrl = $cleanTarget;
        } elseif (preg_match('/^[a-z0-9\.\-]+:\d+$/i', $cleanTarget)) {
            $launchUrl = 'http://' . $cleanTarget;
        }

        $ownerKey = getInstanceOwnerKey($user);
        if (!isset($_SESSION['launched_instances'])) {
            $_SESSION['launched_instances'] = [];
        }
        if (!isset($_SESSION['launched_instances'][$ownerKey])) {
            $_SESSION['launched_instances'][$ownerKey] = [];
        }

        $now = time();
        $ttl = 3600; // 60 minutes per instance launch
        $instance = [
            'challenge_id' => $challengeId,
            'challenge_title' => $title,
            'target_address' => $cleanTarget,
            'raw_target' => $targetInfo,
            'url' => $launchUrl,
            'status' => 'running',
            'launched_at' => $now,
            'expires_at' => $now + $ttl,
            'remaining_seconds' => $ttl
        ];

        $_SESSION['launched_instances'][$ownerKey][$challengeId] = $instance;

        sendJsonResponse([
            'status' => 'success',
            'message' => 'Target instance launched',
            'instance' => $instance
        ]);
        break;

    case 'stop_instance':
        $user = requireAuth();
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $challengeId = (int)($input['challenge_id'] ?? 0);
        $ownerKey = getInstanceOwnerKey($user);
        if ($challengeId && isset($_SESSION['launched_instances'][$ownerKey][$challengeId])) {
            unset($_SESSION['launched_instances'][$ownerKey][$challengeId]);
        }
        sendJsonResponse(['status' => 'success', 'message' => 'Instance terminated']);
        break;

    case 'image':
        $slug = $_GET['slug'] ?? '';
        if (!preg_match('/^[a-z0-9\-_]+$/i', $slug)) {
            http_response_code(400);
            exit('Invalid slug');
        }

        $imagePath = null;
        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("SELECT image_path FROM challenges WHERE slug = ? LIMIT 1");
            $stmt->execute([$slug]);
            $img = $stmt->fetchColumn();
            if ($img) {
                $candidate = __DIR__ . '/../../storage/challenges/' . ltrim($img, '/');
                if (file_exists($candidate)) {
                    $imagePath = $candidate;
                }
            }
        } else {
            foreach (getFallbackChallenges() as $item) {
                if (($item['slug'] ?? '') === $slug && !empty($item['image_path'])) {
                    $candidate = __DIR__ . '/../../storage/challenges/' . ltrim($item['image_path'], '/');
                    if (file_exists($candidate)) {
                        $imagePath = $candidate;
                    }
                    break;
                }
            }
        }

        if (!$imagePath) {
            $dir = __DIR__ . '/../../storage/challenges/' . $slug;
            $files = glob($dir . '/preview_*.*') ?: [];
            if (!empty($files) && file_exists($files[0])) {
                $imagePath = $files[0];
            }
        }

        if ($imagePath && file_exists($imagePath)) {
            $mime = @mime_content_type($imagePath) ?: 'image/png';
            header('Content-Type: ' . $mime);
            header('Cache-Control: no-cache, must-revalidate');
            readfile($imagePath);
            exit;
        }

        http_response_code(404);
        exit('Image not found');
        break;

    default:
        sendJsonResponse(['status' => 'error', 'message' => 'Invalid action'], 400);
}
