import { SQL } from "bun";

const mysql = new SQL({
  adapter: "mysql",
  hostname: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT) || 3306,
  database: process.env.DB_NAME || "itsecwb_mp_s15b",
  username: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "Dlsu1234!",
});

async function main() {
  console.log("Creating comments table...");
  try {
    await mysql`
      CREATE TABLE IF NOT EXISTS comments (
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
    `;
    console.log("Comments table created successfully.");
  } catch (err) {
    console.error("Error creating comments table:", err);
  } finally {
    process.exit(0);
  }
}

main();
