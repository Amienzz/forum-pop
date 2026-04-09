import { appendFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

const logFilePath = join(process.cwd(), "logs", "app.log");

export type LogCategory = "Auth" | "Transaction" | "Admin";

export async function logEvent(category: LogCategory, action: string, userId?: number | null, details?: any) {
  const timestamp = new Date().toISOString();
  const logEntry = JSON.stringify({ timestamp, category, action, userId, details }) + "\n";
  
  try {
    const dir = dirname(logFilePath);
    await mkdir(dir, { recursive: true });
    await appendFile(logFilePath, logEntry);
  } catch (error) {
    console.error("Failed to write to log file", error);
  }
}
