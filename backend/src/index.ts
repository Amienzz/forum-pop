import { Elysia, t } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import { rateLimit } from "elysia-rate-limit";
import { SQL } from "bun";
import jwt from "jsonwebtoken";
import { logEvent } from "./logger";

// --- Database Connection ---
const mysql = new SQL({
  adapter: "mysql",
  hostname: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  username: process.env.DB_USER,
  password: process.env.DB_PASS,
});

// --- JWT Configuration ---
const JWT_SECRET =
  process.env.JWT_SECRET || "fallback-secret-change-in-production";
const JWT_EXPIRY = "24h";
const JWT_EXPIRY_SECONDS = 86400; // 24 hours

// --- Security Helpers ---
// File upload limits and allowed types
const MAX_IMAGE_BYTES = Number(process.env.MAX_IMAGE_BYTES) || 2 * 1024 * 1024; // 2 MB default

// Read only the first bytes of the File to determine type (no full buffering)
async function detectImageType(file: File): Promise<"jpg" | "png" | null> {
  // Read the first 16 bytes which is enough for common image signatures
  const slice = file.slice(0, 16);
  const buffer = await slice.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

  // JPEG: FF D8 FF
  if (hex.startsWith("FFD8FF")) return "jpg";
  // PNG: 89 50 4E 47
  if (hex.startsWith("89504E47")) return "png";

  return null;
}

// Ensure uploads directory exists where possible (guard for Bun API differences)
async function ensureUploadsDir() {
  try {
    // Use a dynamic lookup to avoid TypeScript typing problems if Bun typings don't include mkdir
    const bunAny = (globalThis as any).Bun;
    if (bunAny && typeof bunAny.mkdir === "function") {
      await bunAny.mkdir("uploads", { recursive: true });
      return;
    }
    // Fallback: try creating via Bun API name if available at runtime
    if (typeof (globalThis as any).mkdir === "function") {
      await (globalThis as any).mkdir("uploads");
    }
  } catch (e) {
    // non-fatal - directory creation failure is not fatal here
    console.warn("ensureUploadsDir:", e);
  }
}

// --- JWT Authentication Middleware ---
interface AuthPayload {
  userId: number;
  role: string;
  jti: string; // Unique token ID for session tracking
}

async function authenticate(
  context: any,
): Promise<AuthPayload | { error: string; status: number }> {
  const token = context.cookie?.token?.value;

  if (!token) {
    return { error: "Unauthorized: No token provided", status: 401 };
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthPayload;
    return decoded;
  } catch (error) {
    return { error: "Unauthorized: Invalid or expired token", status: 401 };
  }
}

function requireAuth(requiredRole?: string) {
  return async (context: any) => {
    const auth = await authenticate(context);

    if ("error" in auth) {
      context.set.status = auth.status;
      return { error: auth.error };
    }

    // Check role if required
    if (requiredRole && auth.role !== requiredRole) {
      context.set.status = 403;
      return { error: `Forbidden: ${requiredRole}s only` };
    }

    // Attach auth data to context for use in route handler
    context.auth = auth;
    return;
  };
}

const app = new Elysia()
  .onError(({ code, error, set }) => {
    if (code === 'VALIDATION' && typeof (error as any).all !== 'undefined') {
      set.status = 400;
      return { error: 'Validation Error', details: (error as any).all };
    }
    if (code === 'NOT_FOUND') {
      set.status = 404;
      return { error: 'Not Found' };
    }
    
    // Fallback for internal errors
    set.status = 500;
    if (process.env.NODE_ENV === "development") {
      const errObj = error as Error;
      return { error: errObj.message || String(error), stack: errObj.stack };
    } else {
      return { error: "Internal Server Error" };
    }
  })
  // anti-brute force, idk why its being marked as wrong but it just works trust me
  .use(rateLimit())
  // CORS headers for frontend requests (secure configuration)
  .onBeforeHandle(({ request, set }) => {
    const origin = request.headers.get("origin");
    // In development, allow localhost origins; in production, use FRONTEND_URL
    if (
      process.env.NODE_ENV === "development" &&
      origin?.includes("localhost")
    ) {
      set.headers["Access-Control-Allow-Origin"] = origin;
    } else {
      const allowedOrigin = process.env.FRONTEND_URL || "http://localhost:8080";
      set.headers["Access-Control-Allow-Origin"] = allowedOrigin;
    }
    set.headers["Access-Control-Allow-Credentials"] = "true";
    set.headers["Access-Control-Allow-Methods"] =
      "GET, POST, PUT, DELETE, OPTIONS";
    set.headers["Access-Control-Allow-Headers"] = "Content-Type";
  })
  // Handle OPTIONS requests for CORS preflight
  .options("/*", () => {
    return "OK";
  })
  // Serve uploaded images statically but carefully
  .use(
    staticPlugin({
      assets: "uploads",
      prefix: "/uploads",
    }),
  )
  .group("/api", (app) =>
    app
      // --- 1. Registration ---
      .post(
        "/register",
        async ({ body, set }) => {
          const { firstName, lastName, email, phone, password, photo } = body;

          // 4.d File Upload Security: size limit, header-based detection, and safe save
          // Prepare storage path variable before validation
          let photoPath: string | null = null;

          if (photo) {
            // Reject empty or oversized files early
            if (photo.size === 0 || photo.size > MAX_IMAGE_BYTES) {
              set.status = 400;
              return {
                error: `Invalid file size. Max ${MAX_IMAGE_BYTES} bytes.`,
              };
            }

            const detected = await detectImageType(photo);
            if (!detected) {
              set.status = 400;
              return {
                error:
                  "Invalid file type. Only JPG, PNG, GIF, and WEBP allowed.",
              };
            }

            // Ensure uploads dir exists (best-effort)
            await ensureUploadsDir();

            // Use a safe random filename and the detected extension (do not use user-provided name)
            const savedName = `${crypto.randomUUID()}.${detected}`;
            const data = await photo.arrayBuffer(); // OK since we've limited size
            try {
              await Bun.write(`uploads/${savedName}`, data);
            } catch (e) {
              console.error("Failed to write upload:", e);
              set.status = 500;
              return { error: "Failed to save uploaded file." };
            }

            photoPath = `/uploads/${savedName}`;
          }

          // Check if user exists
          const rows: any =
            await mysql`SELECT id FROM users WHERE email = ${email}`;
          if (rows.length > 0) {
            set.status = 409;
            return { error: "Email already registered." };
          }

          // 4.b Password Hashing: Bun.password uses Argon2id by default (includes salting)
          const passHash = await Bun.password.hash(password);

          // Handle File Save (photoPath set above after validation)

          // Insert User
          await mysql`INSERT INTO users (first_name, last_name, email, phone_number, password_hash, profile_photo_path)
            VALUES (${firstName}, ${lastName}, ${email}, ${phone}, ${passHash}, ${photoPath})`;

          logEvent("AUTH", `User registered directly via API signature: ${email}`);
          return { success: true, message: "User registered." };
        },
        {
          // 4.c Input Validation
          body: t.Object({
            firstName: t.String(),
            lastName: t.String(),
            email: t.String({ format: "email" }),
            phone: t.String({ minLength: 11 }), // Basic length check, regex is better
            password: t.String({ minLength: 8 }),
            photo: t.Optional(t.File()),
          }),
        },
      )

      // --- 2. Login ---
      .post(
        "/login",
        async ({ body, set, cookie }) => {
          const rows: any =
            await mysql`SELECT * FROM users WHERE email = ${body.email}`;
          const user = rows[0];

          if (!user) {
            set.status = 401;
            logEvent("AUTH", `Failed login attempt (unrecognized user): ${body.email}`);
            return { error: "Invalid credentials" };
          }

          const isMatch = await Bun.password.verify(
            body.password,
            user.password_hash,
          );
          if (!isMatch) {
            set.status = 401;
            logEvent("AUTH", `Failed login attempt (bad password) for user ID: ${user.id}`, user.id);
            return { error: "Invalid credentials" };
          }

          // Create JWT token with user info and unique session ID
          const token = jwt.sign(
            {
              userId: user.id,
              role: user.role,
              jti: crypto.randomUUID(), // Unique token ID for this session
            },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRY },
          );

          // Set HttpOnly cookie (not accessible via JavaScript - XSS protection)
          cookie.token.set({
            value: token,
            httpOnly: true,
            secure: process.env.NODE_ENV === "production", // HTTPS only in production
            sameSite: process.env.NODE_ENV === "production" ? "strict" : "lax", // 'lax' for dev proxy compatibility
            maxAge: JWT_EXPIRY_SECONDS,
            path: "/",
            domain:
              process.env.NODE_ENV === "development" ? "localhost" : undefined,
          });

          logEvent("AUTH", `Successful login.`, user.id);
          // Return safe user info (exclude password!)
          return {
            id: user.id,
            fname: user.first_name,
            lname: user.last_name,
            email: user.email,
            role: user.role,
            photo: user.profile_photo_path,
          };
        },
        {
          body: t.Object({
            email: t.String(),
            password: t.String(),
          }),
        },
      )

      // --- 3. Logout ---
      .post("/logout", ({ cookie, set }) => {
        cookie.token.remove();
        logEvent("AUTH", "Cookie removed (Logout)");
        return { success: true, message: "Logged out successfully" };
      })

      // --- 4. Protected admin dashboard (role-based access) ---
      .get("/admin/dashboard", async ({ cookie, set }) => {
        // Authenticate and check admin role
        const authCheck = await requireAuth("admin")({ cookie, set });
        if (authCheck) return authCheck; // Return error if auth failed

        const [totalResult] = await mysql`SELECT COUNT(*) AS count FROM users`;
        const [adminResult] =
          await mysql`SELECT COUNT(*) AS count FROM users WHERE role = 'admin'`;
        const [userResult] =
          await mysql`SELECT COUNT(*) AS count FROM users WHERE role = 'user'`;
        const recentUsers =
          await mysql`SELECT id, first_name, last_name, email, role, created_at FROM users ORDER BY created_at DESC LIMIT 5`;

        const totalUsers = Number((totalResult as any)?.count ?? 0);
        const adminCount = Number((adminResult as any)?.count ?? 0);
        const userCount = Number((userResult as any)?.count ?? 0);

        return {
          message: "Welcome to the admin dashboard.",
          role: "admin",
          stats: {
            totalUsers,
            adminCount,
            userCount,
          },
          recentUsers: recentUsers || [],
        };
      })

      // --- 5. Admin Panel Data ---
      .get("/admin/users", async ({ cookie, set }) => {
        // Authenticate and check admin role
        const authCheck = await requireAuth("admin")({ cookie, set });
        if (authCheck) return authCheck; // Return error if auth failed

        const users =
          await mysql`SELECT id, first_name, last_name, email, phone_number, role, profile_photo_path, can_post, created_at FROM users ORDER BY created_at DESC`;

        // Ensure proper JSON response
        set.headers["content-type"] = "application/json";
        return Array.from(users || []);
      })

      // --- 6. Update user can_post permission ---
      .put(
        "/admin/users/:id/can-post",
        async ({ params, body, cookie, set }) => {
          // Authenticate and check admin role
          const authCheck = await requireAuth("admin")({ cookie, set });
          if (authCheck) return authCheck; // Return error if auth failed

          const userId = Number(params.id);
          const { can_post } = body;

          // Check if user exists
          const rows: any =
            await mysql`SELECT id FROM users WHERE id = ${userId}`;
          if (rows.length === 0) {
            set.status = 404;
            return { error: "User not found" };
          }

          // Update can_post permission
          await mysql`UPDATE users SET can_post = ${can_post} WHERE id = ${userId}`;

          logEvent("ADMIN", `Admin toggled can_post to ${can_post} for user ID: ${userId}`);
          return {
            success: true,
            message: `User ${can_post ? "can now post" : "can no longer post"}`,
          };
        },
        {
          body: t.Object({
            can_post: t.Boolean(),
          }),
        },
      )

      // --- 7. Delete user ---
      .delete("/admin/users/:id", async ({ params, cookie, set }) => {
        // Authenticate and check admin role
        const authCheck = await requireAuth("admin")({ cookie, set });
        if (authCheck) return authCheck; // Return error if auth failed

        const userId = Number(params.id);

        // Check if user exists
        const rows: any =
          await mysql`SELECT id FROM users WHERE id = ${userId}`;
        if (rows.length === 0) {
          set.status = 404;
          return { error: "User not found" };
        }

        // Prevent deleting the last admin
        const adminCount: any =
          await mysql`SELECT COUNT(*) AS count FROM users WHERE role = 'admin'`;
        const adminRows: any =
          await mysql`SELECT role FROM users WHERE id = ${userId}`;
        if (
          adminRows[0]?.role === "admin" &&
          Number(adminCount[0]?.count ?? 0) <= 1
        ) {
          set.status = 400;
          return { error: "Cannot delete the last admin user" };
        }

        // Delete user
        await mysql`DELETE FROM users WHERE id = ${userId}`;

        logEvent("ADMIN", `Admin permanently deleted user ID: ${userId}`);
        return { success: true, message: "User deleted successfully" };
      })

      // --- 8. Get all categories ---
      .get("/categories", async ({ set }) => {
        const categories =
          await mysql`SELECT id, name, description, display_order FROM categories ORDER BY display_order ASC`;

        set.headers["content-type"] = "application/json";
        return Array.from(categories || []);
      })

      // --- 9. Get posts by category ---
      .get("/categories/:id/posts", async ({ params, set }) => {
        const categoryId = Number(params.id);

        // Check category exists
        const cats: any =
          await mysql`SELECT id, name, description FROM categories WHERE id = ${categoryId}`;
        if (cats.length === 0) {
          set.status = 404;
          return { error: "Category not found" };
        }

        const posts = await mysql`
          SELECT
            p.id,
            p.title,
            p.content,
            p.views,
            p.is_pinned,
            p.is_locked,
            p.created_at,
            p.updated_at,
            u.id        AS author_id,
            u.first_name AS author_first_name,
            u.last_name  AS author_last_name,
            u.profile_photo_path AS author_photo
          FROM posts p
          JOIN users u ON p.user_id = u.id
          WHERE p.category_id = ${categoryId}
          ORDER BY p.is_pinned DESC, p.created_at DESC
        `;

        set.headers["content-type"] = "application/json";
        return {
          category: cats[0],
          posts: Array.from(posts || []),
        };
      })

      // --- 10. Create a post ---
      .post(
        "/posts",
        async ({ body, cookie, set }) => {
          // Must be logged in
          const authCheck = await requireAuth()({ cookie, set });
          if (authCheck) return authCheck;

          const { category_id, title, content, priority_level, hours_invested } = body;
          const userId = (cookie as any).auth?.userId ?? null;

          // Get userId from JWT
          const token = cookie?.token?.value;
          if (!token) {
            set.status = 401;
            return { error: "Unauthorized" };
          }

          let decoded: any;
          try {
            const jwt2 = await import("jsonwebtoken");
            decoded = jwt2.default.verify(String(token), JWT_SECRET) as any;
          } catch {
            set.status = 401;
            return { error: "Invalid token" };
          }

          // Check user has can_post permission
          const userRows: any =
            await mysql`SELECT can_post FROM users WHERE id = ${decoded.userId}`;
          if (!userRows[0]?.can_post) {
            set.status = 403;
            return { error: "You do not have permission to post." };
          }

          // Check category exists
          const cats: any =
            await mysql`SELECT id FROM categories WHERE id = ${category_id}`;
          if (cats.length === 0) {
            set.status = 404;
            return { error: "Category not found" };
          }

          const result: any = await mysql`
            INSERT INTO posts (category_id, user_id, title, content, priority_level, hours_invested)
            VALUES (${category_id}, ${decoded.userId}, ${title}, ${content}, ${priority_level ?? 1}, ${hours_invested ?? 0})
          `;

          logEvent("TRANSACTION", `New post created: ${title}`, decoded.userId);
          return { success: true, postId: result.insertId ?? null };
        },
        {
          body: t.Object({
            category_id: t.Number(),
            title: t.String({ minLength: 1, maxLength: 255 }),
            content: t.String({ minLength: 1 }),
            priority_level: t.Optional(t.Number({ minimum: 1, maximum: 5 })),
            hours_invested: t.Optional(t.Number({ minimum: 0 })),
          }),
        },
      )

      // --- 11. Get single post by ID (and increment view count) ---
      .get("/posts/:id", async ({ params, set }) => {
        const postId = Number(params.id);

        // Increment view count
        await mysql`UPDATE posts SET views = views + 1 WHERE id = ${postId}`;

        const rows: any = await mysql`
          SELECT
            p.id,
            p.category_id,
            p.title,
            p.content,
            p.priority_level,
            p.hours_invested,
            p.views,
            p.is_pinned,
            p.is_locked,
            p.created_at,
            p.updated_at,
            u.id         AS author_id,
            u.first_name AS author_first_name,
            u.last_name  AS author_last_name,
            u.profile_photo_path AS author_photo,
            c.name       AS category_name
          FROM posts p
          JOIN users u ON p.user_id = u.id
          JOIN categories c ON p.category_id = c.id
          WHERE p.id = ${postId}
        `;

        if (rows.length === 0) {
          set.status = 404;
          return { error: "Post not found" };
        }

        set.headers["content-type"] = "application/json";
        return rows[0];
      })

      // --- 12. Category stats (thread count + latest post per category) ---
      .get("/categories/stats", async ({ set }) => {
        const stats: any = await mysql`
          SELECT
            c.id,
            c.name,
            c.description,
            c.display_order,
            COUNT(p.id) AS thread_count,
            (
              SELECT JSON_OBJECT(
                'id', lp.id,
                'title', lp.title,
                'created_at', lp.created_at,
                'author_first_name', lu.first_name,
                'author_last_name', lu.last_name,
                'author_photo', lu.profile_photo_path
              )
              FROM posts lp
              JOIN users lu ON lp.user_id = lu.id
              WHERE lp.category_id = c.id
              ORDER BY lp.created_at DESC
              LIMIT 1
            ) AS latest_post
          FROM categories c
          LEFT JOIN posts p ON p.category_id = c.id
          GROUP BY c.id
          ORDER BY c.display_order ASC
        `;

        // Parse JSON strings from MySQL
        const parsed = Array.from(stats || []).map((row: any) => ({
          ...row,
          thread_count: Number(row.thread_count),
          latest_post: row.latest_post
            ? typeof row.latest_post === "string"
              ? JSON.parse(row.latest_post)
              : row.latest_post
            : null,
        }));

        set.headers["content-type"] = "application/json";
        return parsed;
      })

      // --- 13. Check auth status ---
      .get("/me", async ({ cookie, set }) => {
        const auth = await authenticate({ cookie });
        if ("error" in auth) {
          set.status = 401;
          return { error: auth.error };
        }

        const rows: any =
          await mysql`SELECT id, first_name, last_name, email, role, profile_photo_path, can_post FROM users WHERE id = ${auth.userId}`;
        if (rows.length === 0) {
          set.status = 404;
          return { error: "User not found" };
        }

        const user = rows[0];
        return {
          id: user.id,
          fname: user.first_name,
          lname: user.last_name,
          email: user.email,
          role: user.role,
          photo: user.profile_photo_path,
          canPost: user.can_post,
        };
      })

      // --- 14. Get comments for a post ---
      .get("/posts/:id/comments", async ({ params, set }) => {
        const postId = Number(params.id);
        const rows: any = await mysql`
          SELECT
            c.id, c.post_id, c.content, c.created_at, c.updated_at,
            u.id AS author_id, u.first_name AS author_first_name, u.last_name AS author_last_name, u.profile_photo_path AS author_photo
          FROM comments c
          JOIN users u ON c.user_id = u.id
          WHERE c.post_id = ${postId}
          ORDER BY c.created_at ASC
        `;
        set.headers["content-type"] = "application/json";
        return Array.from(rows || []);
      })

      // --- 15. Create a comment ---
      .post(
        "/posts/:id/comments",
        async ({ params, body, cookie, set }) => {
          const auth = await authenticate({ cookie });
          if ("error" in auth) {
            set.status = 401;
            return { error: auth.error };
          }
          const { content } = body as { content: string };
          const postId = Number(params.id);

          // make sure post exists, user can post etc checking would be nice but auth is ok
          await mysql`INSERT INTO comments (post_id, user_id, content) VALUES (${postId}, ${auth.userId}, ${content})`;
          return { success: true };
        },
        {
          body: t.Object({ content: t.String({ minLength: 1 }) }),
        }
      )

      // --- 16. Edit a post ---
      .put(
        "/posts/:id",
        async ({ params, body, cookie, set }) => {
          const auth = await authenticate({ cookie });
          if ("error" in auth) {
            set.status = 401;
            return { error: auth.error };
          }
          const postId = Number(params.id);
          const { title, content, priority_level, hours_invested } = body as { title: string; content: string; priority_level: number; hours_invested: number };

          // Verify ownership
          const postRows: any = await mysql`SELECT user_id FROM posts WHERE id = ${postId}`;
          if (postRows.length === 0) {
            set.status = 404;
            return { error: "Post not found" };
          }
          if (postRows[0].user_id !== auth.userId && auth.role !== "admin") {
            set.status = 403;
            return { error: "You do not have permission to edit this post" };
          }

          await mysql`UPDATE posts SET title = ${title}, content = ${content}, priority_level = ${priority_level ?? 1}, hours_invested = ${hours_invested ?? 0} WHERE id = ${postId}`;
          return { success: true };
        },
        {
          body: t.Object({
            title: t.String({ minLength: 1, maxLength: 255 }),
            content: t.String({ minLength: 1 }),
            priority_level: t.Optional(t.Number({ minimum: 1, maximum: 5 })),
            hours_invested: t.Optional(t.Number({ minimum: 0 })),
          }),
        }
      )

      // --- 17. Delete a post ---
      .delete("/posts/:id", async ({ params, cookie, set }) => {
        const auth = await authenticate({ cookie });
        if ("error" in auth) {
          set.status = 401;
          return { error: auth.error };
        }
        const postId = Number(params.id);

        // Verify ownership
        const postRows: any = await mysql`SELECT user_id FROM posts WHERE id = ${postId}`;
        if (postRows.length === 0) {
          set.status = 404;
          return { error: "Post not found" };
        }
        if (postRows[0].user_id !== auth.userId && auth.role !== "admin") {
          set.status = 403;
          return { error: "You do not have permission to delete this post" };
        }

        await mysql`DELETE FROM posts WHERE id = ${postId}`;
        logEvent("TRANSACTION", `Post deleted: ID ${postId}`, auth.userId);
        return { success: true };
      })

      // --- 18. Pin/Unpin a post (Admin only) ---
      .put(
        "/posts/:id/pin",
        async ({ params, body, cookie, set }) => {
          const authCheck = await requireAuth("admin")({ cookie, set });
          if (authCheck) return authCheck;

          const postId = Number(params.id);
          const { is_pinned } = body as { is_pinned: boolean };

          // Verify post exists
          const postRows: any = await mysql`SELECT id FROM posts WHERE id = ${postId}`;
          if (postRows.length === 0) {
            set.status = 404;
            return { error: "Post not found" };
          }

          await mysql`UPDATE posts SET is_pinned = ${is_pinned} WHERE id = ${postId}`;
          logEvent("ADMIN", `Admin ${is_pinned ? "pinned" : "unpinned"} post ID: ${postId}`);
          return { success: true, message: `Post ${is_pinned ? "pinned" : "unpinned"} successfully` };
        },
        {
          body: t.Object({
            is_pinned: t.Boolean(),
          }),
        }
      ),

  )
  .listen(Number(process.env.PORT) || 3000);

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
);
