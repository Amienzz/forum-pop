import { SQL } from 'bun';
const mysql = new SQL({
  adapter: 'mysql',
  hostname: '127.0.0.1',
  port: 3306,
  database: 'itsecwb_mp_s15b',
  username: 'root',
  password: 'Dlsu1234!'
});

async function seed() {
  try {
    // Check if any user exists
    let users = await mysql`SELECT id FROM users LIMIT 1`;
    let userId;
    
    if (users.length === 0) {
      // Create a test user
      const passHash = await Bun.password.hash("password123");
      const result: any = await mysql`
        INSERT INTO users (first_name, last_name, email, phone_number, password_hash, role, can_post)
        VALUES ('Test', 'User', 'test@example.com', '12345678901', ${passHash}, 'admin', TRUE)
      `;
      userId = result.insertId;
      console.log("Created test user with ID:", userId);
    } else {
      userId = users[0].id;
    }

    // Add a test post
    await mysql`
      INSERT INTO posts (user_id, title, content, view_count, like_count)
      VALUES (${userId}, 'Welcome to the New Forum!', 'This is the first post in our brand new, high-performance community space. Feel free to browse and share your thoughts!', 5, 2)
    `;
    console.log("Added test post successfully.");
  } catch (e) {
    console.error("Seeding failed:", e);
  } finally {
    process.exit(0);
  }
}

seed();
