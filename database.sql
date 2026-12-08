-- ============================================================================
-- RSG ESPORT — Reference MySQL 8+ Database Schema (XAMPP / cPanel Export)
-- Tagline: YOUR GAMES. YOUR WORLD.
-- ============================================================================
-- Usage:
--   1. Create database `rsg_esport` in phpMyAdmin or MySQL CLI.
--   2. Import this file: mysql -u root -p rsg_esport < database.sql
--   3. Create your initial admin account via a one-time setup script using
--      password_hash($password, PASSWORD_ARGON2ID). Never hardcode passwords.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `rsg_esport`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `rsg_esport`;

-- 1. Admins
CREATE TABLE IF NOT EXISTS `admins` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(60) NOT NULL UNIQUE,
  `email` VARCHAR(180) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('superadmin', 'admin') NOT NULL DEFAULT 'admin',
  `failed_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL,
  `last_login_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Categories
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(60) NOT NULL,
  `slug` VARCHAR(64) NOT NULL UNIQUE,
  `description` VARCHAR(240) NOT NULL DEFAULT '',
  `type` ENUM('game', 'app', 'both') NOT NULL DEFAULT 'game',
  `sort_order` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_categories_sort` (`sort_order`)
) ENGINE=InnoDB;

-- 3. Games & Android Apps
CREATE TABLE IF NOT EXISTS `games` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `category_id` INT UNSIGNED NOT NULL,
  `slug` VARCHAR(96) NOT NULL UNIQUE,
  `name` VARCHAR(100) NOT NULL,
  `type` ENUM('game', 'app') NOT NULL DEFAULT 'game',
  `short_description` VARCHAR(220) NOT NULL,
  `full_description` TEXT NOT NULL,
  `features_json` JSON NOT NULL,
  `developer` VARCHAR(80) NOT NULL,
  `version` VARCHAR(32) NOT NULL,
  `file_size_label` VARCHAR(32) NOT NULL,
  `file_size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `android_requirement` VARCHAR(40) NOT NULL DEFAULT 'Android 9.0+',
  `architecture` VARCHAR(40) NOT NULL DEFAULT 'arm64-v8a',
  `package_name` VARCHAR(120) NOT NULL,
  `apk_file_id` VARCHAR(128) NOT NULL,
  `sha256_hash` CHAR(64) NOT NULL DEFAULT '',
  `icon_path` VARCHAR(255) NOT NULL DEFAULT '',
  `banner_path` VARCHAR(255) NOT NULL DEFAULT '',
  `screenshots_json` JSON NOT NULL,
  `rating` DECIMAL(2,1) NOT NULL DEFAULT 4.5,
  `download_count` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `release_date` DATE NOT NULL,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `is_trending` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_games_category` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT,
  INDEX `idx_games_pub_type` (`is_published`, `type`),
  INDEX `idx_games_downloads` (`download_count` DESC),
  INDEX `idx_games_release` (`release_date` DESC)
) ENGINE=InnoDB;

-- 4. Downloads Audit Log
CREATE TABLE IF NOT EXISTS `downloads` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `game_id` INT UNSIGNED NOT NULL,
  `version` VARCHAR(32) NOT NULL,
  `ip_hash` CHAR(64) NOT NULL,
  `user_agent` VARCHAR(255) NOT NULL DEFAULT '',
  `downloaded_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_downloads_game` FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON DELETE CASCADE,
  INDEX `idx_downloads_game_time` (`game_id`, `downloaded_at`)
) ENGINE=InnoDB;

-- 5. Banners
CREATE TABLE IF NOT EXISTS `banners` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `game_id` INT UNSIGNED NOT NULL,
  `title` VARCHAR(100) NOT NULL,
  `subtitle` VARCHAR(200) NOT NULL,
  `cta_label` VARCHAR(40) NOT NULL DEFAULT 'View Game',
  `image_path` VARCHAR(255) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_banners_game` FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. Website Settings
CREATE TABLE IF NOT EXISTS `website_settings` (
  `id` TINYINT UNSIGNED PRIMARY KEY DEFAULT 1,
  `site_name` VARCHAR(60) NOT NULL DEFAULT 'RSG ESPORT',
  `tagline` VARCHAR(120) NOT NULL DEFAULT 'YOUR GAMES. YOUR WORLD.',
  `hero_title` VARCHAR(120) NOT NULL DEFAULT 'ENTER THE WORLD OF GAMING',
  `hero_subtitle` VARCHAR(220) NOT NULL DEFAULT 'Discover, Download and Play Your Favourite Android Games.',
  `contact_email` VARCHAR(160) NOT NULL DEFAULT 'support@rsgesport.gg',
  `max_upload_size_mb` SMALLINT UNSIGNED NOT NULL DEFAULT 150,
  `announcement` VARCHAR(200) NOT NULL DEFAULT '',
  `maintenance_mode` TINYINT(1) NOT NULL DEFAULT 0,
  `footer_text` VARCHAR(200) NOT NULL DEFAULT 'RSG ESPORT. Verified Android APKs for competitive players.',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO `website_settings` (`id`) VALUES (1) ON DUPLICATE KEY UPDATE `site_name` = VALUES(`site_name`);

-- Seed default categories
INSERT IGNORE INTO `categories` (`name`, `slug`, `description`, `type`, `sort_order`) VALUES
  ('Tactical FPS', 'tactical-fps', 'Competitive first-person and arena shooters tuned for high refresh rates.', 'game', 1),
  ('Battle Royale', 'battle-royale', 'Large-scale squad survival and tactical drop zones.', 'game', 2),
  ('Action RPG', 'action-rpg', 'Open-world quests, boss raids, and real-time combat engines.', 'game', 3),
  ('Racing', 'racing', 'Midnight drift circuits, telemetry tuning, and simulation tracks.', 'game', 4),
  ('Strategy & MOBA', 'strategy-moba', 'Five-versus-five ranked lanes and real-time command arenas.', 'game', 5),
  ('Esports Utilities', 'esports-utilities', 'FPS overlays, network ping optimizers, and controller mappers.', 'app', 6),
  ('Streaming & Capture', 'streaming-capture', 'Low-overhead gameplay recorders, voice mixers, and scrim tools.', 'app', 7);
