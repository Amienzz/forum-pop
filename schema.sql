CREATE DATABASE IF NOT EXISTS itsecwb_mp_s15b;
USE itsecwb_mp_s15b;

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(255) NOT NULL,
	last_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone_number VARCHAR(50) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    profile_photo_path VARCHAR(255),
    role ENUM('user', 'admin') DEFAULT 'user',
    can_post BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Check if column exists and add it if it doesn't
ALTER TABLE users ADD COLUMN can_post BOOLEAN DEFAULT FALSE;

-- Categories table for forum sections
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Posts table for forum discussions
CREATE TABLE posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    content LONGTEXT NOT NULL,
    priority_level INT DEFAULT 1,
    hours_invested INT DEFAULT 0,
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

-- Seed default categories
INSERT INTO categories (name, description, display_order) VALUES
('Instructions and Schedule', 'Important information and schedule updates', 1),
('Changelog', 'Game updates and patch notes', 2),
('Bug Reports', 'Report bugs and issues', 3),
('Localization Bugs', 'Language and localization issues', 4),
('Community Clips', 'Share your gameplay clips and videos', 5),
('Community Hero Ideas', 'Suggest new hero ideas and abilities', 6),
('Community Item Ideas', 'Suggest new item ideas and mechanics', 7);

-- Seed a default admin account
-- Password will need to be manually hashed if inserting directly,
-- or use the registration endpoint and manually update the role in DB later.

-- Comments table for post replies
CREATE TABLE comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    user_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_post (post_id),
    INDEX idx_user (user_id)
);
