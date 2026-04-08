-- Migration: Add categories and posts tables for forum functionality
USE itsecwb_mp_s15b;

-- Create categories table if it doesn't exist
CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create posts table if it doesn't exist
CREATE TABLE IF NOT EXISTS posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    content LONGTEXT NOT NULL,
    views INT DEFAULT 0,
    is_pinned BOOLEAN DEFAULT FALSE,
    is_locked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_category (category_id),
    INDEX idx_user (user_id),
    INDEX idx_created (created_at)
);

-- Seed default categories (only insert if they don't exist)
INSERT IGNORE INTO categories (name, description, display_order) VALUES
('Instructions and Schedule', 'Important information and schedule updates', 1),
('Changelog', 'Game updates and patch notes', 2),
('Bug Reports', 'Report bugs and issues', 3),
('Localization Bugs', 'Language and localization issues', 4),
('Community Clips', 'Share your gameplay clips and videos', 5),
('Community Hero Ideas', 'Suggest new hero ideas and abilities', 6),
('Community Item Ideas', 'Suggest new item ideas and mechanics', 7);
