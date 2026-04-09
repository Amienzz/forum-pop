import { Elysia, t } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import { cors } from "@elysiajs/cors";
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
  .use(cors({
    origin: true, // Reflect origin (allow all localhost variations)
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
  }))
  // anti-brute force, idk why its being marked as wrong but it just works trust me
  .use(rateLimit())
  .onError(({ code, error, set }) => {
    const isDebug = process.env.DEBUG === "true";
    if (isDebug) {
      return { 
        error: "An unexpected error occurred.", 
        detail: error.message, 
        stack: error.stack,
        code 
      };
    }
    return { error: "An unexpected error occurred." };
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
          const insertResult: any = await mysql`INSERT INTO users (first_name, last_name, email, phone_number, password_hash, profile_photo_path)
            VALUES (${firstName}, ${lastName}, ${email}, ${phone}, ${passHash}, ${photoPath})`;

          logEvent("Auth", "User registered", insertResult?.insertId || null, { email });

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
            logEvent("Auth", "Failed login attempt", null, { email: body.email, reason: "User not found" });
            set.status = 401;
            return { error: "Invalid credentials" };
          }

          const isMatch = await Bun.password.verify(
            body.password,
            user.password_hash,
          );
          if (!isMatch) {
            logEvent("Auth", "Failed login attempt", user.id, { email: body.email, reason: "Invalid password" });
            set.status = 401;
            return { error: "Invalid credentials" };
          }

          logEvent("Auth", "User logged in", user.id, { email: user.email });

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
      .post("/logout", async ({ cookie, set }) => {
        let userId = null;
        const token = cookie.token?.value;
        if (token) {
          try {
            const decoded = jwt.verify(token, JWT_SECRET) as AuthPayload;
            userId = decoded.userId;
          } catch {}
        }
        
        if (userId) {
          logEvent("Auth", "User logged out", userId);
        }
        
        cookie.token.remove();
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
        logEvent("Admin", "Deleted user", (cookie as any).auth?.userId, { deletedUserId: userId });

        return { success: true, message: "User deleted successfully" };
      })

      // --- Admin: Toggle user role ---
      .put(
        "/admin/users/:id/role",
        async ({ params, body, cookie, set }) => {
          const authCheck = await requireAuth("admin")({ cookie, set });
          if (authCheck) return authCheck;

          const userId = Number(params.id);
          const { role } = body;
          
          if (role !== "admin" && role !== "user") {
            set.status = 400;
            return { error: "Invalid role" };
          }

          // Check if user exists
          const rows: any = await mysql`SELECT id, role FROM users WHERE id = ${userId}`;
          if (rows.length === 0) {
            set.status = 404;
            return { error: "User not found" };
          }

          // Prevent demoting last admin
          if (rows[0].role === "admin" && role === "user") {
            const adminCount: any = await mysql`SELECT COUNT(*) AS count FROM users WHERE role = 'admin'`;
            if (Number(adminCount[0]?.count ?? 0) <= 1) {
              set.status = 400;
              return { error: "Cannot demote the last admin user" };
            }
          }

          await mysql`UPDATE users SET role = ${role} WHERE id = ${userId}`;
          logEvent("Admin", `Updated user role to ${role}`, (cookie as any).auth?.userId, { targetUserId: userId });

          return { success: true, message: `User role updated to ${role}` };
        },
        {
          body: t.Object({
            role: t.String(),
          }),
        }
      )

      // --- Admin: Delete any post ---
      .delete("/admin/posts/:id", async ({ params, cookie, set }) => {
        const authCheck = await requireAuth("admin")({ cookie, set });
        if (authCheck) return authCheck;

        const postId = Number(params.id);
        const rows: any = await mysql`SELECT id FROM posts WHERE id = ${postId}`;
        if (rows.length === 0) {
          set.status = 404;
          return { error: "Post not found" };
        }

        await mysql`DELETE FROM posts WHERE id = ${postId}`;
        logEvent("Admin", "Admin deleted post", (cookie as any).auth?.userId, { deletedPostId: postId });

        return { success: true, message: "Post deleted successfully" };
      })

      // --- Admin: View action logs ---
      .get("/admin/logs", async ({ cookie, set }) => {
        const authCheck = await requireAuth("admin")({ cookie, set });
        if (authCheck) return authCheck;

        const logs = await mysql`
          SELECT l.*, u.email as user_email 
          FROM action_logs l 
          LEFT JOIN users u ON l.user_id = u.id 
          ORDER BY l.created_at DESC 
          LIMIT 100
        `;
        set.headers["content-type"] = "application/json";
        return Array.from(logs || []);
      })

      // --- 8. Regular User Actions - Posts ---
      .post("/posts", async ({ body, cookie, set }) => {
        const authCheck = await requireAuth()({ cookie, set });
        if (authCheck) return authCheck;
        
        const userId = (cookie as any).auth?.userId;
        const { title, content } = body;

        const result: any = await mysql`
          INSERT INTO posts (user_id, title, content)
          VALUES (${userId}, ${title}, ${content})
        `;
        logEvent("Transaction", "Post created", userId, { postId: result.insertId });
        return { success: true, postId: result.insertId };
      }, {
        body: t.Object({
          title: t.String({ minLength: 1, maxLength: 255 }),
          content: t.String({ minLength: 1 })
        })
      })

      .get("/posts", async ({ set }) => {
        const posts = await mysql`
          SELECT p.*, u.first_name, u.last_name, u.profile_photo_path
          FROM posts p
          JOIN users u ON p.user_id = u.id
          ORDER BY p.created_at DESC
        `;
        set.headers["content-type"] = "application/json";
        return Array.from(posts || []);
      })

      .get("/posts/:id", async ({ params, set }) => {
        const id = Number(params.id);
        
        // increment view_count
        await mysql`UPDATE posts SET view_count = view_count + 1 WHERE id = ${id}`;

        const posts: any = await mysql`
          SELECT p.*, u.first_name, u.last_name, u.profile_photo_path
          FROM posts p
          JOIN users u ON p.user_id = u.id
          WHERE p.id = ${id}
        `;
        
        if (!posts || posts.length === 0) {
          set.status = 404;
          return { error: "Post not found" };
        }

        set.headers["content-type"] = "application/json";
        return posts[0];
      })

      .put("/posts/:id", async ({ params, body, cookie, set }) => {
        const authCheck = await requireAuth()({ cookie, set });
        if (authCheck) return authCheck;

        const id = Number(params.id);
        const userId = (cookie as any).auth?.userId;
        const { title, content } = body;

        const posts: any = await mysql`SELECT user_id FROM posts WHERE id = ${id}`;
        if (!posts || posts.length === 0) {
          set.status = 404;
          return { error: "Post not found" };
        }
        if (posts[0].user_id !== userId) {
          logEvent("Transaction", "Unauthorized post edit attempt", userId, { postId: id });
          set.status = 403;
          return { error: "You can only edit your own posts" };
        }

        await mysql`UPDATE posts SET title = ${title}, content = ${content} WHERE id = ${id}`;
        logEvent("Transaction", "Post edited", userId, { postId: id });
        return { success: true };
      }, {
        body: t.Object({
          title: t.String({ minLength: 1, maxLength: 255 }),
          content: t.String({ minLength: 1 })
        })
      })

      .delete("/posts/:id", async ({ params, cookie, set }) => {
        const authCheck = await requireAuth()({ cookie, set });
        if (authCheck) return authCheck;

        const id = Number(params.id);
        const userId = (cookie as any).auth?.userId;
        const role = (cookie as any).auth?.role;

        const posts: any = await mysql`SELECT user_id FROM posts WHERE id = ${id}`;
        if (!posts || posts.length === 0) {
          set.status = 404;
          return { error: "Post not found" };
        }
        
        // Only owner or admin can delete
        if (posts[0].user_id !== userId && role !== 'admin') {
          logEvent("Transaction", "Unauthorized post delete attempt", userId, { postId: id });
          set.status = 403;
          return { error: "You can only delete your own posts" };
        }

        await mysql`DELETE FROM posts WHERE id = ${id}`;
        logEvent("Transaction", "Post deleted", userId, { postId: id });
        return { success: true };
      })

      .post("/posts/:id/like", async ({ params, set }) => {
        const id = Number(params.id);
        await mysql`UPDATE posts SET like_count = like_count + 1 WHERE id = ${id}`;
        logEvent("Transaction", "Post liked", null, { postId: id });
        return { success: true };
      })
  )
  .listen({
    port: Number(process.env.PORT) || 3000,
    tls: {
      cert: Bun.file("cert.pem"),
      key: Bun.file("key.pem"),
    }
  });

console.log(
  `🦊 Elysia is running at https://${app.server?.hostname}:${app.server?.port}`,
);
