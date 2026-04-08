# Database Schema Quick Reference

## Quick Overview

Your forum database has 3 main tables:

### users
- Stores user accounts and authentication
- Fields: id, first_name, last_name, email, phone_number, password_hash, profile_photo_path, role, can_post, created_at

### categories
- Stores forum section categories
- Fields: id, name, description, display_order, created_at
- Pre-populated with 7 default categories

### posts
- Stores forum discussions/threads
- Fields: id, category_id, user_id, title, content, views, is_pinned, is_locked, created_at, updated_at

## Table Relationships

```
users (1) ──── (N) posts
categories (1) ──── (N) posts
```

## Setup Instructions

### For Fresh Installation
```bash
mysql -h localhost -u root -p < schema.sql
```

### For Existing Database
```bash
mysql -h localhost -u root -p < migrate_posts.sql
```

## Key Features

- **Foreign Keys**: posts automatically cascade delete when users or categories are deleted
- **Indexes**: Optimized for fast queries on category_id, user_id, and created_at
- **Auto Timestamps**: created_at and updated_at are automatically managed
- **Markdown Support**: Post content stored as LONGTEXT for rich formatting

## Default Categories

1. Instructions and Schedule
2. Changelog
3. Bug Reports
4. Localization Bugs
5. Community Clips
6. Community Hero Ideas
7. Community Item Ideas

## Post Fields Explained

| Field | Type | Purpose |
|-------|------|---------|
| title | VARCHAR(255) | Post title |
| content | LONGTEXT | Post body (supports Markdown) |
| category_id | INT | Which category the post is in (1-7) |
| user_id | INT | Who created the post |
| views | INT | View counter |
| is_pinned | BOOLEAN | Featured/pinned status |
| is_locked | BOOLEAN | Locked from replies |
| created_at | TIMESTAMP | Creation timestamp |
| updated_at | TIMESTAMP | Last modified timestamp |

## Verification Commands

Check if tables exist:
```sql
USE itsecwb_mp_s15b;
SHOW TABLES;
```

View table structure:
```sql
DESC posts;
DESC categories;
DESC users;
```

View default categories:
```sql
SELECT * FROM categories ORDER BY display_order;
```

## Common Operations

### Create a new post
```sql
INSERT INTO posts (category_id, user_id, title, content) 
VALUES (1, 5, 'Post Title', 'Post content here');
```

### Get posts in a category
```sql
SELECT p.*, u.first_name, u.last_name 
FROM posts p
JOIN users u ON p.user_id = u.id
WHERE p.category_id = 3
ORDER BY p.created_at DESC;
```

### Get user's posts
```sql
SELECT * FROM posts 
WHERE user_id = 5 
ORDER BY created_at DESC;
```

### Pin a post
```sql
UPDATE posts SET is_pinned = TRUE WHERE id = 10;
```

### Lock a post from replies
```sql
UPDATE posts SET is_locked = TRUE WHERE id = 10;
```

## Important Notes

- Users must have `can_post = TRUE` to create posts (enforced in backend)
- Post content supports Markdown formatting (renderer in frontend)
- Deleting a user deletes all their posts
- Deleting a category deletes all posts in that category
- Views counter must be incremented manually by backend when post is viewed