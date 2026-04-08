# Database Migration Instructions

## Overview

This document provides instructions for setting up the forum database schema, including the new posts and categories tables.

## Schema Overview

The forum uses the following tables:

### 1. `users` table
- Stores user account information
- Fields: id, first_name, last_name, email, phone_number, password_hash, profile_photo_path, role, can_post, created_at

### 2. `categories` table (NEW)
- Stores forum category information
- Fields: id, name, description, display_order, created_at
- Contains 7 default categories (Instructions and Schedule, Changelog, Bug Reports, etc.)

### 3. `posts` table (NEW)
- Stores forum posts/discussions
- Fields: id, category_id, user_id, title, content, views, is_pinned, is_locked, created_at, updated_at
- Has foreign keys to categories and users tables
- Includes indexes for better query performance

## Migration Steps

### Option 1: Fresh Database Setup (Recommended for new installations)

1. Drop the existing database (if upgrading):
```sql
DROP DATABASE IF EXISTS itsecwb_mp_s15b;
```

2. Run the complete schema.sql file:
```bash
mysql -h localhost -u root -p < schema.sql
```

Replace:
- `localhost` with your DB_HOST
- `root` with your DB_USER
- Enter your password when prompted

### Option 2: Migrate Existing Database

If you already have a database with the users table, run the migration file:

```bash
mysql -h localhost -u root -p < migrate_posts.sql
```

Or run directly in MySQL:

```sql
USE itsecwb_mp_s15b;

-- Create categories table
CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create posts table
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

-- Seed default categories
INSERT IGNORE INTO categories (name, description, display_order) VALUES
('Instructions and Schedule', 'Important information and schedule updates', 1),
('Changelog', 'Game updates and patch notes', 2),
('Bug Reports', 'Report bugs and issues', 3),
('Localization Bugs', 'Language and localization issues', 4),
('Community Clips', 'Share your gameplay clips and videos', 5),
('Community Hero Ideas', 'Suggest new hero ideas and abilities', 6),
('Community Item Ideas', 'Suggest new item ideas and mechanics', 7);
```

## Tables Schema Details

### categories Table
```sql
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### posts Table
```sql
CREATE TABLE posts (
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
```

## Default Categories

The following 7 categories are automatically seeded:

1. **Instructions and Schedule** - Important information and schedule updates
2. **Changelog** - Game updates and patch notes
3. **Bug Reports** - Report bugs and issues
4. **Localization Bugs** - Language and localization issues
5. **Community Clips** - Share your gameplay clips and videos
6. **Community Hero Ideas** - Suggest new hero ideas and abilities
7. **Community Item Ideas** - Suggest new item ideas and mechanics

## Verification

After migration, verify the tables were created:

```sql
USE itsecwb_mp_s15b;

-- Check categories table
SHOW TABLES LIKE 'categories';
DESC categories;
SELECT * FROM categories;

-- Check posts table
SHOW TABLES LIKE 'posts';
DESC posts;
```

## Post Structure

When creating a post, the following information is stored:

- **category_id**: ID of the category the post belongs to (1-7)
- **user_id**: ID of the user who created the post
- **title**: The post title (up to 255 characters)
- **content**: The post content (supports Markdown, stored as LONGTEXT)
- **views**: Number of times the post has been viewed (defaults to 0)
- **is_pinned**: Whether the post is pinned/featured (defaults to false)
- **is_locked**: Whether the post is locked from new replies (defaults to false)
- **created_at**: Timestamp when the post was created
- **updated_at**: Timestamp when the post was last updated

## Notes

- Posts are automatically deleted when a user is deleted (CASCADE)
- Posts are automatically deleted when a category is deleted (CASCADE)
- Use indexes for faster queries on category_id, user_id, and creation date
- LONGTEXT allows for very large post content (up to 4GB in theory)
- Timestamps are automatically managed by the database

## Support

If you encounter issues during migration:

1. Ensure your MySQL user has appropriate permissions (CREATE, ALTER, INSERT)
2. Verify the database exists or will be created: `itsecwb_mp_s15b`
3. Check that the users table exists before running migrations
4. Review MySQL error messages for specific issues