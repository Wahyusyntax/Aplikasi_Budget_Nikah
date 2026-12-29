-- =========================================================
-- Budget Nikah — Skema Database (MySQL 5.7+ / MariaDB 10.3+)
-- Jalankan: mysql -u USER -p DATABASE < config/schema.sql
-- atau lewat: php bin/install.php
-- =========================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS items;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS checklist;
DROP TABLE IF EXISTS funders;
DROP TABLE IF EXISTS events;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------- users -------------------------
CREATE TABLE users (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name            VARCHAR(80)  NOT NULL,
  email           VARCHAR(150) NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  failed_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until    DATETIME     NULL,
  last_login_at   DATETIME     NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------- events (acara pernikahan) -------------------------
CREATE TABLE events (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id        INT UNSIGNED NOT NULL,
  title          VARCHAR(120) NOT NULL,
  bride_name     VARCHAR(80)  NULL,
  groom_name     VARCHAR(80)  NULL,
  akad_date      DATE         NULL,
  reception_date DATE         NULL,
  venue          VARCHAR(150) NULL,
  city           VARCHAR(80)  NULL,
  guest_target   INT UNSIGNED NOT NULL DEFAULT 0,
  total_budget   DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  notes          TEXT         NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_events_user (user_id),
  CONSTRAINT fk_events_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------- categories (pos anggaran) -------------------------
CREATE TABLE categories (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id       INT UNSIGNED NOT NULL,
  name           VARCHAR(100) NOT NULL,
  color          VARCHAR(9)   NOT NULL DEFAULT '#6366f1',
  planned_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  sort_order     INT          NOT NULL DEFAULT 0,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_categories_event (event_id),
  CONSTRAINT fk_categories_event FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------- items (rincian anggaran) -------------------------
CREATE TABLE items (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id    INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NULL,
  name        VARCHAR(150) NOT NULL,
  vendor      VARCHAR(150) NULL,
  unit        VARCHAR(30)  NOT NULL DEFAULT 'paket',
  qty         DECIMAL(10,2) NOT NULL DEFAULT 1.00,
  unit_price  DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  is_required TINYINT(1)   NOT NULL DEFAULT 1,
  status      ENUM('rencana','negosiasi','deal','lunas') NOT NULL DEFAULT 'rencana',
  due_date    DATE         NULL,
  notes       VARCHAR(500) NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_items_event (event_id),
  KEY idx_items_category (category_id),
  CONSTRAINT fk_items_event    FOREIGN KEY (event_id)    REFERENCES events (id)     ON DELETE CASCADE,
  CONSTRAINT fk_items_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------- payments (DP / pelunasan) -------------------------
CREATE TABLE payments (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id   INT UNSIGNED NOT NULL,
  item_id    INT UNSIGNED NULL,
  label      VARCHAR(150) NOT NULL,
  amount     DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  paid_at    DATE         NOT NULL,
  method     ENUM('transfer','tunai','kartu_debit','ewallet','kredit') NOT NULL DEFAULT 'transfer',
  payer      VARCHAR(80)  NULL,
  note       VARCHAR(255) NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_payments_event (event_id),
  KEY idx_payments_item (item_id),
  CONSTRAINT fk_payments_event FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE,
  CONSTRAINT fk_payments_item  FOREIGN KEY (item_id)  REFERENCES items (id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------- funders (pembagi beban biaya) -------------------------
CREATE TABLE funders (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id      INT UNSIGNED NOT NULL,
  name          VARCHAR(100) NOT NULL,
  relation      ENUM('pengantin_wanita','pengantin_pria','keluarga_wanita','keluarga_pria','sponsor','pinjaman','hibah') NOT NULL DEFAULT 'pengantin_wanita',
  share_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  paid_amount   DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  note          VARCHAR(255) NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_funders_event (event_id),
  CONSTRAINT fk_funders_event FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------- checklist (timeline persiapan) -------------------------
CREATE TABLE checklist (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id   INT UNSIGNED NOT NULL,
  title      VARCHAR(200) NOT NULL,
  category   VARCHAR(60)  NOT NULL DEFAULT 'Umum',
  due_date   DATE         NULL,
  done       TINYINT(1)   NOT NULL DEFAULT 0,
  done_at    DATETIME     NULL,
  sort_order INT          NOT NULL DEFAULT 0,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_checklist_event (event_id),
  CONSTRAINT fk_checklist_event FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
