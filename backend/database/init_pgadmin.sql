-- ========================================================
--  İlanKontrol — pgAdmin / PostgreSQL Başlangıç SQL Betiği
-- ========================================================
-- Bu scripti pgAdmin Query Tool (Sorgu Aracı) içinde çalıştırarak
-- tüm tabloları ve başlangıç kullanıcılarını oluşturabilirsiniz.

-- 1. Gerekli Eklentiler (Opsiyonel / pgvector yüklüyse)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. users (Kullanıcılar ve Roller) Tablosu
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    full_name VARCHAR(255) NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'user', -- admin, moderator, user, visitor
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verification_code VARCHAR(10) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL
);

-- 3. analyses (İş İlanı Analizleri) Tablosu
CREATE TABLE IF NOT EXISTS analyses (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    job_title VARCHAR(255),
    company_name VARCHAR(255),
    source_url VARCHAR(500),
    posting_text TEXT NOT NULL,
    rule_score INTEGER NOT NULL DEFAULT 0,
    ml_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    bert_score DOUBLE PRECISION NULL,
    final_score DOUBLE PRECISION NOT NULL,
    risk_label VARCHAR(50) NOT NULL, -- Low, Medium, High
    company_verification JSONB NULL,
    explanation JSONB NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. reports (Moderatör Şikayet Kuyruğu) Tablosu
CREATE TABLE IF NOT EXISTS reports (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    analysis_id VARCHAR(36) REFERENCES analyses(id) ON DELETE CASCADE,
    snippet TEXT NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Pending', -- Pending, Approved, Rejected
    reported_by_email VARCHAR(255),
    reviewed_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL
);

-- 5. feedbacks (Kullanıcı Geri Bildirimleri) Tablosu
CREATE TABLE IF NOT EXISTS feedbacks (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    analysis_id VARCHAR(36) REFERENCES analyses(id) ON DELETE CASCADE,
    is_correct BOOLEAN NOT NULL,
    user_label VARCHAR(50) NULL,
    comment TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. model_versions (Makine Öğrenmesi Model Metrikleri) Tablosu
CREATE TABLE IF NOT EXISTS model_versions (
    id VARCHAR(36) PRIMARY KEY,
    created_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    version_tag VARCHAR(50) NOT NULL,
    recall DOUBLE PRECISION NOT NULL,
    f1_score DOUBLE PRECISION NOT NULL,
    pr_auc DOUBLE PRECISION NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    trained_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. daily_stats (Günlük İstatistikler) Tablosu
CREATE TABLE IF NOT EXISTS daily_stats (
    id VARCHAR(36) PRIMARY KEY,
    stat_date DATE UNIQUE NOT NULL,
    total_analyses INTEGER NOT NULL DEFAULT 0,
    low_count INTEGER NOT NULL DEFAULT 0,
    medium_count INTEGER NOT NULL DEFAULT 0,
    high_count INTEGER NOT NULL DEFAULT 0,
    report_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 8. email_challenges (E-posta Doğrulama ve Şifre Sıfırlama Kodları) Tablosu
-- Her kullanıcı için amaç başına (kayıt doğrulama / şifre sıfırlama) tek aktif kod tutulur.
-- Kodun kendisi değil, özeti (hash) saklanır. Zamanlar Unix saniyesi olarak tutulur.
CREATE TABLE IF NOT EXISTS email_challenges (
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose VARCHAR(16) NOT NULL,
    code_hash VARCHAR(64) NOT NULL,
    issued_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL,
    PRIMARY KEY (user_id, purpose)
);

-- İndeksler (Sorgu Hızlandırma)
CREATE INDEX IF NOT EXISTS idx_analyses_user ON analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_analyses_date ON analyses(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- ========================================================
-- 9. Başlangıç Kullanıcı Hesapları (Seed Data)
-- Parolalar backend ile aynı yöntemle (PBKDF2-SHA256, 310000 tur, rastgele salt) özetlenmiştir.
-- ========================================================

-- Admin: admin@ilankontrol.com / Admin123!
INSERT INTO users (id, full_name, email, password_hash, role, is_active, is_verified, created_at)
VALUES (
    'usr-admin-01',
    'Sistem Yöneticisi',
    'admin@ilankontrol.com',
    'pbkdf2_sha256$310000$MS2WIpa790H2NG6YZQ9ewg==$6J3Zz_OGJeBjiCuQJSz-3-uqcEYEiOhx9D2YvhLJTKM=',
    'admin',
    TRUE,
    TRUE,
    CURRENT_TIMESTAMP
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name;

-- Moderatör: moderator@ilankontrol.com / Mod123!
INSERT INTO users (id, full_name, email, password_hash, role, is_active, is_verified, created_at)
VALUES (
    'usr-mod-01',
    'Moderatör Yetkilisi',
    'moderator@ilankontrol.com',
    'pbkdf2_sha256$310000$FLSwglFoP3Y8brKE54CdNQ==$hY7vAXSJF3x2lEi8ycfxee14gMxMy037OBI1HagTCHA=',
    'moderator',
    TRUE,
    TRUE,
    CURRENT_TIMESTAMP
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name;

-- Kayıtlı Kullanıcı: kullanici@ilankontrol.com / User123!
INSERT INTO users (id, full_name, email, password_hash, role, is_active, is_verified, created_at)
VALUES (
    'usr-user-01',
    'Ahmet Yılmaz',
    'kullanici@ilankontrol.com',
    'pbkdf2_sha256$310000$COVdfAFmkD1vm7ZcJwSaRA==$6_V7jJGKgBx2PWbqaJu4-3BFk8IyUOTC4tcaVefcr1k=',
    'user',
    TRUE,
    TRUE,
    CURRENT_TIMESTAMP
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name;

-- Ziyaretçi: ziyaretci@ilankontrol.com / Visitor123!
INSERT INTO users (id, full_name, email, password_hash, role, is_active, is_verified, created_at)
VALUES (
    'usr-visitor-01',
    'Misafir Ziyaretçi',
    'ziyaretci@ilankontrol.com',
    'pbkdf2_sha256$310000$Pdh20kcP8E19fx7AOz90ww==$e5e9qMhKbFpYuXk0lG4dbqFW3c5Uhh8VNEVqjGwJFKQ=',
    'visitor',
    TRUE,
    TRUE,
    CURRENT_TIMESTAMP
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, full_name = EXCLUDED.full_name;

-- Örnek Model Versiyonu
INSERT INTO model_versions (id, created_by, version_tag, recall, f1_score, pr_auc, is_active)
VALUES ('mv-init-01', 'usr-admin-01', 'EMSCAD-LR-v1.0', 0.86, 0.74, 0.79, TRUE)
ON CONFLICT (id) DO NOTHING;

-- Örnek Moderasyon Şikayeti
INSERT INTO reports (id, snippet, reason, status, reported_by_email)
VALUES (
    'rep-sample-01',
    'Trendyol adına evden çalışacak e-ticaret onay personeli. 650 TL IBAN teminatı istendi.',
    'WhatsApp yönlendirmeli ön ücret ve IBAN talebi var.',
    'Pending',
    'ahmet.y@gmail.com'
) ON CONFLICT (id) DO NOTHING;
