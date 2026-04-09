import { appendFile, mkdir } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";

export type LogCategory = "AUTH" | "TRANSACTION" | "ADMIN" | "SYSTEM";

const LOG_DIR = join(process.cwd(), "logs");
const LOG_FILE = join(LOG_DIR, "app.log");

export async function logEvent(category: LogCategory, message: string, userId?: number | string) {
  try {
    if (!existsSync(LOG_DIR)) {
      await mkdir(LOG_DIR, { recursive: true });
    }
    const timestamp = new Date().toISOString();
    const userSignature = userId ? `[User:${userId}]` : "[System/Guest]";
    const logLine = `[${timestamp}] [${category}] ${userSignature} - ${message}\n`;
    await appendFile(LOG_FILE, logLine, "utf8");
  } catch (error) {
    console.error("Failed to write to app.log:", error);
  }
}
