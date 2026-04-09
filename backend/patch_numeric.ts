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
  console.log("Altering posts table...");
  try {
    await mysql`
      ALTER TABLE posts 
      ADD COLUMN priority_level INT DEFAULT 1, 
      ADD COLUMN hours_invested INT DEFAULT 0;
    `;
    console.log("Posts table altered successfully.");
  } catch (err) {
    console.error("Error altering posts table:", err);
  } finally {
    process.exit(0);
  }
}

main();
