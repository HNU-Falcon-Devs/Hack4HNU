<?php
/**
 * HNU CTF - Challenge Attachment & Photo Upload Handler
 * Safely processes administrator-uploaded challenge attachments (.zip, files)
 * and optional challenge preview photos.
 */

require_once __DIR__ . '/../config/database.php';

function sanitizeSlugForPath($slug) {
    $clean = preg_replace('/[^a-zA-Z0-9\-_]/', '', (string)$slug);
    return $clean ?: 'challenge-' . time();
}

function handleAttachmentUpload($challengeId, $slug, $file) {
    if (empty($file) || $file['error'] !== UPLOAD_ERR_OK) {
        return ['status' => 'error', 'message' => 'File upload error or no file provided.'];
    }

    $allowedExtensions = [
        'zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz',
        'pcap', 'pcapng', 'cap',
        'txt', 'md', 'pdf', 'log', 'conf', 'ini', 'cfg', 'env', 'bak',
        'py', 'c', 'cpp', 'h', 'java', 'go', 'rs', 'rb', 'sh', 'ps1', 'js', 'ts', 'html', 'css', 'php',
        'json', 'csv', 'xml', 'yaml', 'yml', 'sql', 'db', 'sqlite',
        'bin', 'elf', 'exe', 'dll', 'so', 'apk', 'ipa', 'img', 'iso', 'ovpn',
        'key', 'pem', 'pub', 'crt', 'enc', 'asc', 'gpg',
        'wav', 'mp3', 'mp4', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'
    ];

    $cleanSlug = sanitizeSlugForPath($slug);
    $rawName = basename($file['name']);
    $filename = preg_replace('/[^a-zA-Z0-9\.\-_ ()]/', '_', $rawName);
    if (empty($filename)) {
        $filename = 'attachment_' . time();
    }
    $ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));

    // Handle special files without extension (like raw sha1 hash filenames)
    if (empty($ext) && preg_match('/^[a-f0-9]{40}$/i', $filename)) {
        // Valid git/sha hash filename
    } elseif (!in_array($ext, $allowedExtensions)) {
        return ['status' => 'error', 'message' => "File type '{$ext}' is not permitted."];
    }

    $targetDir = __DIR__ . '/../../storage/challenges/' . $cleanSlug . '/attachments/';
    if (!is_dir($targetDir)) {
        mkdir($targetDir, 0755, true);
    }

    $destination = $targetDir . $filename;
    if (!move_uploaded_file($file['tmp_name'], $destination)) {
        return ['status' => 'error', 'message' => 'Failed to move uploaded file to protected storage.'];
    }

    $fileSize = filesize($destination);
    $mimeType = @mime_content_type($destination) ?: 'application/octet-stream';
    $relativePath = $cleanSlug . '/attachments/' . $filename;
    $attachmentId = null;

    $pdo = getDatabaseConnection();
    if ($pdo) {
        try {
            // Remove existing duplicate record for same filename on this challenge if replacing
            $delStmt = $pdo->prepare("DELETE FROM challenge_attachments WHERE challenge_id = ? AND filename = ?");
            $delStmt->execute([$challengeId, $filename]);

            $stmt = $pdo->prepare("
                INSERT INTO challenge_attachments (challenge_id, filename, relative_path, file_size, mime_type, created_at)
                VALUES (?, ?, ?, ?, ?, NOW())
            ");
            $stmt->execute([$challengeId, $filename, $relativePath, $fileSize, $mimeType]);
            $attachmentId = (int)$pdo->lastInsertId();
        } catch (Exception $e) {
            error_log("Failed to insert attachment record: " . $e->getMessage());
        }
    }

    return [
        'status' => 'success',
        'id' => $attachmentId,
        'filename' => $filename,
        'file_size' => $fileSize,
        'mime_type' => $mimeType,
        'relative_path' => $relativePath
    ];
}

function handlePhotoUpload($challengeId, $slug, $file) {
    if (empty($file) || $file['error'] !== UPLOAD_ERR_OK) {
        return ['status' => 'error', 'message' => 'Photo upload error or no file provided.'];
    }

    $allowedImageExts = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
    $rawName = basename($file['name']);
    $ext = strtolower(pathinfo($rawName, PATHINFO_EXTENSION));

    if (!in_array($ext, $allowedImageExts)) {
        return ['status' => 'error', 'message' => 'Invalid photo format. Allowed: png, jpg, jpeg, gif, webp'];
    }

    $cleanSlug = sanitizeSlugForPath($slug);
    $targetDir = __DIR__ . '/../../storage/challenges/' . $cleanSlug . '/';
    if (!is_dir($targetDir)) {
        mkdir($targetDir, 0755, true);
    }

    // Remove previous preview_* files
    foreach (glob($targetDir . 'preview_*.*') ?: [] as $old) {
        @unlink($old);
    }

    $photoFilename = 'preview_' . time() . '.' . $ext;
    $destination = $targetDir . $photoFilename;

    if (!move_uploaded_file($file['tmp_name'], $destination)) {
        return ['status' => 'error', 'message' => 'Failed to save uploaded preview photo.'];
    }

    $relativePath = $cleanSlug . '/' . $photoFilename;

    $pdo = getDatabaseConnection();
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("UPDATE challenges SET image_path = ? WHERE id = ?");
            $stmt->execute([$relativePath, $challengeId]);
        } catch (Exception $e) {
            error_log("Failed to update challenge image_path: " . $e->getMessage());
        }
    }

    return [
        'status' => 'success',
        'image_path' => $relativePath,
        'filename' => $photoFilename
    ];
}
