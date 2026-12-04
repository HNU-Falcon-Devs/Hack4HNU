<?php
/**
 * HNU CTF - Security & Anti-Cheat Telemetry Event API Endpoint
 * Records AI tab/paste/focus-switch detections (ChatGPT, Gemini, DeepSeek, etc.)
 * and screenshot events for the authenticated participant.
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';

setupCorsHeaders();
ensureSessionStarted();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJsonResponse(['status' => 'error', 'message' => 'Method not allowed'], 405);
}

$user = requireAuth();
$input = json_decode(file_get_contents('php://input'), true) ?? [];

$allowedEvents = [
    'AI_TAB_DETECTED',
    'TAB_SWITCH_DETECTED',
    'AI_PASTE_DETECTED',
    'SCREENSHOT_DETECTED'
];

$eventType = strtoupper(trim((string)($input['event_type'] ?? 'AI_TAB_DETECTED')));
if (!in_array($eventType, $allowedEvents)) {
    $eventType = 'AI_TAB_DETECTED';
}

$allowedThreats = ['Low', 'Medium', 'High', 'Critical'];
$threatLevel = trim((string)($input['threat_level'] ?? 'High'));
if (!in_array($threatLevel, $allowedThreats)) {
    $threatLevel = 'High';
}

$reason = trim((string)($input['detection_reason'] ?? 'Suspicious external AI tab or paste activity detected.'));
$reason = substr($reason, 0, 500);
$challengeId = !empty($input['challenge_id']) ? (int)$input['challenge_id'] : null;
$challengeName = !empty($input['challenge_name']) ? substr(trim((string)$input['challenge_name']), 0, 250) : null;
$ip = getClientIP();

$pdo = getDatabaseConnection();
$dbConnected = isDatabaseConnected();

if ($dbConnected && $pdo) {
    try {
        // Ensure event_type supports new AI detection event types even on older imported schemas
        try {
            $colStmt = $pdo->query("SHOW COLUMNS FROM security_logs LIKE 'event_type'");
            $col = $colStmt->fetch();
            if ($col && stripos($col['Type'] ?? '', 'AI_TAB_DETECTED') === false) {
                $pdo->exec("ALTER TABLE security_logs MODIFY COLUMN event_type VARCHAR(64) NOT NULL");
            }
        } catch (Throwable $alterErr) {
            // Ignore if unable to alter
        }

        $stmt = $pdo->prepare("
            INSERT INTO security_logs
                (user_id, username, ip_address, challenge_id, challenge_name, event_type, result, threat_level, detection_reason, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'TRIGGERED', ?, ?, NOW())
        ");
        $stmt->execute([
            (int)$user['id'],
            $user['username'],
            $ip,
            $challengeId,
            $challengeName,
            $eventType,
            $threatLevel,
            $reason
        ]);
    } catch (Throwable $error) {
        error_log('Failed to record security event: ' . $error->getMessage());
    }
} else {
    // Offline / Demo mode file log so Admin SOC Monitor sees live AI detections
    $eventsFile = __DIR__ . '/../../storage/ai_security_events.json';
    $existing = [];
    if (file_exists($eventsFile)) {
        $decoded = json_decode(file_get_contents($eventsFile), true);
        if (is_array($decoded)) $existing = $decoded;
    }

    array_unshift($existing, [
        'id' => time() . rand(10, 99),
        'user_id' => (int)$user['id'],
        'username' => $user['username'],
        'ip_address' => $ip,
        'challenge_id' => $challengeId,
        'challenge_name' => $challengeName,
        'event_type' => $eventType,
        'result' => 'TRIGGERED',
        'threat_level' => $threatLevel,
        'detection_reason' => $reason,
        'created_at' => date('Y-m-d H:i:s')
    ]);

    $existing = array_slice($existing, 0, 200);
    $dir = dirname($eventsFile);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    @file_put_contents($eventsFile, json_encode($existing, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
}

sendJsonResponse([
    'status' => 'success',
    'logged' => true,
    'event_type' => $eventType,
    'threat_level' => $threatLevel
]);
