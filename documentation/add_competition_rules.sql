-- Run this once against an existing hnu_ctf database to enable editable rules.
CREATE TABLE IF NOT EXISTS `competition_rules` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `content` TEXT NOT NULL,
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_competition_rules_order` (`sort_order`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `competition_rules` (`id`, `title`, `content`, `sort_order`) VALUES
(1, 'Play Fair', 'Compete with integrity. Cheating, exploiting the platform itself, or using unauthorized tools against the infrastructure results in disqualification.', 1),
(2, 'No Flag Sharing', 'Flags, solutions, and hints must not be shared with other teams. Collaboration is only allowed between members of the same team.', 2),
(3, 'No Attacks on Infrastructure', 'Do not attack the scoreboard, the CTF platform, other teams, or any server outside the scope of a challenge. Do not perform DoS or brute-force attacks.', 3),
(4, 'Flag Format', 'Unless a challenge says otherwise, flags follow the official event format HNU{...} shown in the challenge description. Submit flags only through the platform.', 4),
(5, 'No AI Use', 'Do not use AI tools for hints, analysis, code, or challenge solutions. Anyone caught using AI may be suspended for 30 minutes or for another duration at the admins'' discretion.', 5),
(6, 'Scoring & Ties', 'Points are awarded per solved challenge. In case of a tie, the team that reached the score first ranks higher.', 6),
(7, 'Report Issues', 'If you encounter a system error or cannot submit a flag, report it to an administrator immediately. Report bugs or unintended solutions instead of abusing them.', 7);
