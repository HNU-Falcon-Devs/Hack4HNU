<?php
/**
 * HNU CTF - Authentication API Endpoint
 * Handles login, session state checks, and logout.
 * Role-based access (admin, participant). No public registration.
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/rate_limit.php';
require_once __DIR__ . '/../includes/audit_logger.php';

setupCorsHeaders();
ensureSessionStarted();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? ($method === 'POST' ? 'login' : 'me');

// Input payload decoding
$input = json_decode(file_get_contents('php://input'), true) ?? $_POST;

switch ($action) {
    case 'login':
        if ($method !== 'POST') {
            sendJsonResponse(['status' => 'error', 'message' => 'Method not allowed'], 405);
        }

        // Check if incoming IP is blocked or rate limited
        checkIpSecurityEnforcement();

        $username = trim($input['username'] ?? '');
        $password = $input['password'] ?? '';

        if (empty($username) || empty($password)) {
            sendJsonResponse(['status' => 'error', 'message' => 'Username and password are required.'], 400);
        }

        $pdo = getDatabaseConnection();
        $dbConnected = isDatabaseConnected();
        $ip = getClientIP();

        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("SELECT id, username, password_hash, role, team_id, team_name, is_active FROM users WHERE username = ? LIMIT 1");
            $stmt->execute([$username]);
            $user = $stmt->fetch();

            if ($user && password_verify($password, $user['password_hash'])) {
                if (!$user['is_active']) {
                    sendJsonResponse(['status' => 'error', 'message' => 'Account is deactivated. Contact the administrator.'], 403);
                }

                // Valid login
                $_SESSION['user_id'] = (int)$user['id'];
                $_SESSION['username'] = $user['username'];
                $_SESSION['role'] = $user['role'];
                $_SESSION['team_id'] = !empty($user['team_id']) ? (int)$user['team_id'] : null;
                $_SESSION['team_name'] = $user['team_name'] ?? null;

                // Update login metadata
                $update = $pdo->prepare("UPDATE users SET last_login_at = NOW(), last_login_ip = ? WHERE id = ?");
                $update->execute([$ip, $user['id']]);

                logSecurityEvent(
                    'AUTH_SUCCESS',
                    'CORRECT',
                    'Low',
                    "User '{$username}' logged in successfully as {$user['role']}",
                    $user['id'],
                    $username,
                    $ip
                );

                sendJsonResponse([
                    'status' => 'success',
                    'message' => 'Login successful',
                    'db_connected' => true,
                    'user' => [
                        'id' => (int)$user['id'],
                        'username' => $user['username'],
                        'role' => $user['role'],
                        'team_id' => $_SESSION['team_id'],
                        'team_name' => $_SESSION['team_name']
                    ]
                ]);
            } else {
                // Invalid credentials
                logSecurityEvent(
                    'AUTH_FAILED',
                    'INCORRECT',
                    'Low',
                    "Failed authentication attempt for username '{$username}' from {$ip}",
                    null,
                    $username,
                    $ip
                );

                sendJsonResponse(['status' => 'error', 'message' => 'Invalid username or password.'], 401);
            }
        } else {
            // DATABASE NOT YET CONNECTED: Clear fallback demo mode
            // 4 participants per team + 1 administrator
            $demoAccounts = [
                'admin'          => ['pass' => 'Admin@HNU2026!', 'role' => 'admin',       'id' => 1, 'team_id' => null, 'team_name' => null],
                // Team Alpha (4 Participants)
                'cyberspartan'   => ['pass' => 'Participant123!', 'role' => 'participant', 'id' => 2, 'team_id' => 1,    'team_name' => 'Team Alpha'],
                'alpha_hunter'   => ['pass' => 'Participant123!', 'role' => 'participant', 'id' => 3, 'team_id' => 1,    'team_name' => 'Team Alpha'],
                'alpha_sentry'   => ['pass' => 'Participant123!', 'role' => 'participant', 'id' => 4, 'team_id' => 1,    'team_name' => 'Team Alpha'],
                'alpha_vanguard' => ['pass' => 'Participant123!', 'role' => 'participant', 'id' => 5, 'team_id' => 1,    'team_name' => 'Team Alpha'],
                // Team Bravo (4 Participants)
                'bravo_falcon'   => ['pass' => 'Participant123!', 'role' => 'participant', 'id' => 6, 'team_id' => 2,    'team_name' => 'Team Bravo'],
                'bravo_shadow'   => ['pass' => 'Participant123!', 'role' => 'participant', 'id' => 7, 'team_id' => 2,    'team_name' => 'Team Bravo'],
                'bravo_cipher'   => ['pass' => 'Participant123!', 'role' => 'participant', 'id' => 8, 'team_id' => 2,    'team_name' => 'Team Bravo'],
                'bravo_specter'  => ['pass' => 'Participant123!', 'role' => 'participant', 'id' => 9, 'team_id' => 2,    'team_name' => 'Team Bravo']
            ];

            $overridePass = $_SESSION['demo_password_overrides'][$username] ?? null;
            $expectedPass = $overridePass !== null ? $overridePass : ($demoAccounts[$username]['pass'] ?? null);

            if (isset($demoAccounts[$username]) && $password === $expectedPass) {
                $acc = $demoAccounts[$username];
                $_SESSION['user_id'] = $acc['id'];
                $_SESSION['username'] = $username;
                $_SESSION['role'] = $acc['role'];
                $_SESSION['team_id'] = $acc['team_id'];
                $_SESSION['team_name'] = $acc['team_name'];

                sendJsonResponse([
                    'status' => 'success',
                    'message' => 'Logged in (DEMO MODE: MySQL database not yet imported)',
                    'db_connected' => false,
                    'is_demo' => true,
                    'user' => [
                        'id' => $acc['id'],
                        'username' => $username,
                        'role' => $acc['role'],
                        'team_id' => $acc['team_id'],
                        'team_name' => $acc['team_name']
                    ]
                ]);
            } else {
                sendJsonResponse([
                    'status' => 'error',
                    'message' => 'Invalid credentials or database not yet configured. Default accounts: admin (Admin@HNU2026!) or cyberspartan / alpha_hunter / bravo_falcon (Participant123!).'
                ], 401);
            }
        }
        break;

    case 'me':
        $userId = $_SESSION['user_id'] ?? null;
        if (!$userId) {
            sendJsonResponse([
                'status' => 'unauthenticated',
                'db_connected' => isDatabaseConnected(),
                'user' => null
            ]);
        }

        $isSuspended = false;
        $remainingSeconds = 0;
        $reason = "You're suspended for 30mins.... you're doing something not in the rules";

        $dbConnected = isDatabaseConnected();
        $pdo = getDatabaseConnection();

        if ($dbConnected && $pdo) {
            $uStmt = $pdo->prepare("SELECT suspended_until, suspension_reason, team_id, team_name FROM users WHERE id = ?");
            $uStmt->execute([$userId]);
            $u = $uStmt->fetch(PDO::FETCH_ASSOC);

            if ($u) {
                $_SESSION['team_id'] = $u['team_id'];
                $_SESSION['team_name'] = $u['team_name'];

                $now = time();
                if (!empty($u['suspended_until']) && strtotime($u['suspended_until']) > $now) {
                    $isSuspended = true;
                    $remainingSeconds = strtotime($u['suspended_until']) - $now;
                    if (!empty($u['suspension_reason'])) {
                        $reason = $u['suspension_reason'];
                    }
                }

                // Check team suspension
                if (!$isSuspended && !empty($u['team_id'])) {
                    $tStmt = $pdo->prepare("SELECT suspended_until, suspension_reason FROM teams WHERE id = ?");
                    $tStmt->execute([$u['team_id']]);
                    $t = $tStmt->fetch(PDO::FETCH_ASSOC);
                    if ($t && !empty($t['suspended_until']) && strtotime($t['suspended_until']) > $now) {
                        $isSuspended = true;
                        $remainingSeconds = strtotime($t['suspended_until']) - $now;
                        if (!empty($t['suspension_reason'])) {
                            $reason = $t['suspension_reason'];
                        }
                    }
                }
            }
        } else {
            // Check demo session suspension
            $now = time();
            $uSusp = $_SESSION['demo_suspensions']['users'][$userId] ?? null;
            if ($uSusp && $uSusp['until'] > $now) {
                $isSuspended = true;
                $remainingSeconds = $uSusp['until'] - $now;
                $reason = $uSusp['reason'] ?? $reason;
            }
            $teamId = $_SESSION['team_id'] ?? null;
            if (!$isSuspended && $teamId) {
                $tSusp = $_SESSION['demo_suspensions']['teams'][$teamId] ?? null;
                if ($tSusp && $tSusp['until'] > $now) {
                    $isSuspended = true;
                    $remainingSeconds = $tSusp['until'] - $now;
                    $reason = $tSusp['reason'] ?? $reason;
                }
            }
        }

        sendJsonResponse([
            'status' => 'authenticated',
            'db_connected' => $dbConnected,
            'user' => [
                'id' => $_SESSION['user_id'],
                'username' => $_SESSION['username'],
                'role' => $_SESSION['role'],
                'team_id' => $_SESSION['team_id'] ?? null,
                'team_name' => $_SESSION['team_name'] ?? null,
                'is_suspended' => $isSuspended,
                'suspension_remaining' => $remainingSeconds,
                'suspension_reason' => $reason
            ]
        ]);
        break;

    case 'change_password':
        if ($method !== 'POST') {
            sendJsonResponse(['status' => 'error', 'message' => 'Method not allowed'], 405);
        }
        $userId = $_SESSION['user_id'] ?? null;
        $username = $_SESSION['username'] ?? null;
        if (!$userId || !$username) {
            sendJsonResponse(['status' => 'error', 'message' => 'Authentication required'], 401);
        }

        $currentPassword = $input['current_password'] ?? '';
        $newPassword = $input['new_password'] ?? '';

        if (empty($currentPassword) || empty($newPassword)) {
            sendJsonResponse(['status' => 'error', 'message' => 'Current password and new password are required.'], 400);
        }
        if (strlen($newPassword) < 6) {
            sendJsonResponse(['status' => 'error', 'message' => 'New password must be at least 6 characters.'], 400);
        }

        $pdo = getDatabaseConnection();
        $dbConnected = isDatabaseConnected();

        if ($dbConnected && $pdo) {
            $stmt = $pdo->prepare("SELECT password_hash FROM users WHERE id = ? LIMIT 1");
            $stmt->execute([$userId]);
            $row = $stmt->fetch();
            if (!$row || !password_verify($currentPassword, $row['password_hash'])) {
                sendJsonResponse(['status' => 'error', 'message' => 'Current password is incorrect.'], 401);
            }

            $newHash = password_hash($newPassword, PASSWORD_BCRYPT);
            try {
                $upd = $pdo->prepare("UPDATE users SET password_hash = ?, plain_password = ? WHERE id = ?");
                $upd->execute([$newHash, $newPassword, $userId]);
            } catch (Exception $e) {
                $upd = $pdo->prepare("UPDATE users SET password_hash = ? WHERE id = ?");
                $upd->execute([$newHash, $userId]);
            }

            sendJsonResponse(['status' => 'success', 'message' => 'Password updated successfully.']);
        } else {
            $_SESSION['demo_password_overrides'][$username] = $newPassword;
            sendJsonResponse(['status' => 'success', 'message' => 'Password updated for current session.']);
        }
        break;

    case 'logout':
        $_SESSION = [];
        if (ini_get("session.use_cookies")) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000,
                $params["path"], $params["domain"],
                $params["secure"], $params["httponly"]
            );
        }
        session_destroy();
        sendJsonResponse(['status' => 'success', 'message' => 'Logged out successfully']);
        break;

    default:
        sendJsonResponse(['status' => 'error', 'message' => 'Unknown action'], 400);
}

