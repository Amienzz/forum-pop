# Forum Database Schema Documentation

## Overview

The forum database stores user accounts, forum categories, and user-created posts with comprehensive support for forum management features.

## Database Name
`itsecwb_mp_s15b`

## Entity Relationship Diagram

```
┌─────────────┐
│   users     │
├─────────────┤
│ id (PK)     │
│ first_name  │
│ last_name   │
│ email       │
│ phone_num   │
│ password    │
│ photo_path  │
│ role        │
│ can_post    │
│ created_at  │
└──────┬──────┘
       │
       │ (1:N)
       │
       ├──────────────┐
       │              │
       ▼              ▼
┌─────────────┐  ┌──────────────┐
│   posts     │  │  (admin)     │
├─────────────┤  └──────────────┘
│ id (PK)     │
│ category_id │──┐
│ user_id (FK)──┐
│ title       │  │
│ content     │  │
│ views       │  │
│ is_pinned   │  │
│ is_locked   │  │
│ created_at  │  │
│ updated_at  │  │
└─────────────┘  │
                 │
         ┌───────┘
         │
         ▼
┌──────────────────┐
│  categories      │
├──────────────────┤
│ id (PK)          │
│ name             │
│ description      │
│ display_order    │
│ created_at       │
└──────────────────┘
```

## Table Definitions

### 1. users Table

Stores user account information and authentication details.

| Column | Type | Constraints | Default | Description |
|--------|------|-------------|---------|-------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | - | Unique user identifier |
| first_name | VARCHAR(255) | NOT NULL | - | User's first name |
| last_name | VARCHAR(255) | NOT NULL | - | User's last name |
| email | VARCHAR(255) | NOT NULL, UNIQUE | - | User's email address |
| phone_number | VARCHAR(50) | NOT NULL | - | User's phone number |
| password_hash | VARCHAR(255) | NOT NULL | - | Hashed password (Argon2id) |
| profile_photo_path | VARCHAR(255) | NULLABLE | NULL | Path to user's profile photo |
| role | ENUM('user', 'admin') | DEFAULT | 'user' | User's role in the forum |
| can_post | BOOLEAN | DEFAULT | FALSE | Whether user can create posts |
| created_at | TIMESTAMP | DEFAULT | CURRENT_TIMESTAMP | Account creation timestamp |

**Indexes:**
- PRIMARY KEY on `id`
- UNIQUE on `email`

### 2. categories Table

Stores forum category information for organizing posts.

| Column | Type | Constraints | Default | Description |
|--------|------|-------------|---------|-------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | - | Unique category identifier |
| name | VARCHAR(255) | NOT NULL, UNIQUE | - | Category name (e.g., "Bug Reports") |
| description | TEXT | NULLABLE | NULL | Category description |
| display_order | INT | DEFAULT | 0 | Display order in forum (lower numbers first) |
| created_at | TIMESTAMP | DEFAULT | CURRENT_TIMESTAMP | Category creation timestamp |

**Indexes:**
- PRIMARY KEY on `id`
- UNIQUE on `name`

**Default Categories:**
1. Instructions and Schedule
2. Changelog
3. Bug Reports
4. Localization Bugs
5. Community Clips
6. Community Hero Ideas
7. Community Item Ideas

### 3. posts Table

Stores forum posts/discussions created by users.

| Column | Type | Constraints | Default | Description |
|--------|------|-------------|---------|-------------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | - | Unique post identifier |
| category_id | INT | NOT NULL, FK | - | References categories.id |
| user_id | INT | NOT NULL, FK | - | References users.id |
| title | VARCHAR(255) | NOT NULL | - | Post title |
| content | LONGTEXT | NOT NULL | - | Post content (supports Markdown) |
| views | INT | DEFAULT | 0 | Number of times post was viewed |
| is_pinned | BOOLEAN | DEFAULT | FALSE | Whether post is pinned/featured |
| is_locked | BOOLEAN | DEFAULT | FALSE | Whether post is locked from replies |
| created_at | TIMESTAMP | DEFAULT | CURRENT_TIMESTAMP | Post creation timestamp |
| updated_at | TIMESTAMP | DEFAULT/ON UPDATE | CURRENT_TIMESTAMP | Last update timestamp |

**Indexes:**
- PRIMARY KEY on `id`
- FOREIGN KEY on `category_id` → categories.id (ON DELETE CASCADE)
- FOREIGN KEY on `user_id` → users.id (ON DELETE CASCADE)
- INDEX on `category_id` (for category filtering)
- INDEX on `user_id` (for user's posts)
- INDEX on `created_at` (for sorting by date)

## Relationships

### users → posts (1:N)
- One user can create many posts
- A post is owned by exactly one user
- Deletion: When a user is deleted, all their posts are deleted (CASCADE)

### categories → posts (1:N)
- One category contains many posts
- A post belongs to exactly one category
- Deletion: When a category is deleted, all posts in that category are deleted (CASCADE)

## Data Types Rationale

- **VARCHAR(255)**: Used for title and category names to save space while handling typical forum content
- **LONGTEXT**: Used for post content to support long, detailed posts with Markdown formatting
- **BOOLEAN**: Used for flags like is_pinned, is_locked, and can_post
- **TIMESTAMP**: Automatic timestamp management for audit trails
- **INT AUTO_INCREMENT**: Standard primary keys for all tables

## Constraints & Integrity

- **Entity Integrity**: Primary keys ensure unique identification of each record
- **Referential Integrity**: Foreign keys with CASCADE deletion maintain data consistency
- **Domain Integrity**: ENUM for role, BOOLEAN for flags, NOT NULL for critical fields
- **Unique Constraints**: Email for users, name for categories

## Indexes Strategy

### Performance Considerations

1. **category_id Index**: Fast filtering of posts by category
2. **user_id Index**: Quick retrieval of user's posts
3. **created_at Index**: Efficient sorting and filtering by date
4. **Email Index**: Fast user lookups during login

These indexes improve query performance without significantly impacting insert/update performance.

## Common Queries

### Get all posts in a category
```sql
SELECT p.*, u.first_name, u.last_name 
FROM posts p
JOIN users u ON p.user_id = u.id
WHERE p.category_id = ?
ORDER BY p.created_at DESC;
```

### Get user's posts
```sql
SELECT * FROM posts 
WHERE user_id = ? 
ORDER BY created_at DESC;
```

### Get trending posts (by views)
```sql
SELECT * FROM posts 
ORDER BY views DESC 
LIMIT 10;
```

### Get pinned posts in category
```sql
SELECT * FROM posts 
WHERE category_id = ? AND is_pinned = TRUE 
ORDER BY created_at DESC;
```

## Capacity Planning

- **users**: Supports millions of users
- **categories**: Supports hundreds of categories
- **posts**: Supports billions of posts
- **content size**: LONGTEXT can store up to 4GB per post

## Migration from schema.sql

Run the following command to apply the schema:

```bash
mysql -h localhost -u root -p < schema.sql
```

For existing databases, use:

```bash
mysql -h localhost -u root -p < migrate_posts.sql
```

## Future Enhancements

Possible future tables to consider:
- **comments/replies**: For threaded discussions
- **post_votes**: For upvoting/downvoting posts
- **tags**: For better post categorization
- **moderation_logs**: For audit trails of admin actions
- **attachments**: For file uploads to posts