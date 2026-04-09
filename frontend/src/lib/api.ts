const API_BASE =
  (import.meta as any).env?.VITE_API_URL || "https://localhost:3000/api";

export interface StoredUser {
  id: number;
  fname: string;
  lname: string;
  email: string;
  role: string;
  photo?: string | null;
}

export function getStoredUser(): StoredUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user");
    if (!raw) return null;
    const user = JSON.parse(raw) as StoredUser;
    return user?.role != null ? user : null;
  } catch {
    return null;
  }
}

export interface AdminDashboardData {
  message: string;
  role: string;
  stats: { totalUsers: number; adminCount: number; userCount: number };
  recentUsers: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    role: string;
    created_at: string;
  }[];
}

export async function fetchAdminDashboard(): Promise<AdminDashboardData> {
  const res = await fetch(`${API_BASE}/admin/dashboard`, {
    credentials: "include", // Send HttpOnly cookies with request
  });

  // Check status before parsing
  if (!res.ok) {
    const contentType = res.headers.get("content-type");
    if (contentType?.includes("application/json")) {
      const data = await res.json();
      throw new Error(
        ((data as any)?.detail 
          ? `${(data as any).error} (Detail: ${(data as any).detail})` 
          : (data as any)?.error) || "Failed to load dashboard."
      );
    }
    if (res.status === 401) throw new Error("Unauthorized. Please log in.");
    if (res.status === 403) throw new Error("Access denied. Admin only.");
    throw new Error(`Request failed with status ${res.status}`);
  }

  const data = await res.json();
  return data as AdminDashboardData;
}

export interface AdminUserRow {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  role: string;
  profile_photo_path: string | null;
  can_post: boolean;
  created_at: string;
}

export async function fetchAdminUsers(): Promise<AdminUserRow[]> {
  const res = await fetch(`${API_BASE}/admin/users`, {
    credentials: "include", // Send HttpOnly cookies with request
  });

  // Check status before parsing
  if (!res.ok) {
    const contentType = res.headers.get("content-type");
    if (contentType?.includes("application/json")) {
      const data = await res.json();
      throw new Error(
        ((data as any)?.detail 
          ? `${(data as any).error} (Detail: ${(data as any).detail})` 
          : (data as any)?.error) || "Failed to load users."
      );
    }
    if (res.status === 401) throw new Error("Unauthorized. Please log in.");
    if (res.status === 403) throw new Error("Access denied. Admin only.");
    throw new Error(`Request failed with status ${res.status}`);
  }

  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function updateUserCanPost(
  userId: number,
  canPost: boolean,
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/users/${userId}/can-post`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ can_post: canPost }),
  });

  if (!res.ok) {
    const contentType = res.headers.get("content-type");
    if (contentType?.includes("application/json")) {
      const data = await res.json();
      throw new Error(
        ((data as any)?.detail 
          ? `${(data as any).error} (Detail: ${(data as any).detail})` 
          : (data as any)?.error) || "Failed to update user."
      );
    }
    if (res.status === 401) throw new Error("Unauthorized. Please log in.");
    if (res.status === 403) throw new Error("Access denied. Admin only.");
    throw new Error(`Request failed with status ${res.status}`);
  }
}

export async function deleteUser(userId: number): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
    method: "DELETE",
    credentials: "include",
  });

  if (!res.ok) {
    const contentType = res.headers.get("content-type");
    if (contentType?.includes("application/json")) {
      const data = await res.json();
      throw new Error(
        ((data as any)?.detail 
          ? `${(data as any).error} (Detail: ${(data as any).detail})` 
          : (data as any)?.error) || "Failed to delete user."
      );
    }
    if (res.status === 401) throw new Error("Unauthorized. Please log in.");
    if (res.status === 403) throw new Error("Access denied. Admin only.");
    throw new Error(`Request failed with status ${res.status}`);
  }
}

export async function updateUserRole(userId: number, role: string): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/users/${userId}/role`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ role }),
  });
  if (!res.ok) throw new Error("Failed to update user role");
}

export async function adminDeletePost(postId: number): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/posts/${postId}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to delete post.");
}

export interface ActionLog {
  id: number;
  user_id: number | null;
  user_email: string | null;
  action: string;
  detail: string | null;
  ip_address: string | null;
  created_at: string;
}

export async function fetchAdminLogs(): Promise<ActionLog[]> {
  const res = await fetch(`${API_BASE}/admin/logs`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to fetch logs.");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

// ─── Posts ────────────────────────────────────────────────────────────────

export interface PostRow {
  id: number;
  user_id: number;
  title: string;
  content: string;
  view_count: number;
  like_count: number;
  created_at: string;
  updated_at: string;
  first_name: string;
  last_name: string;
  profile_photo_path: string | null;
}

export async function fetchPosts(): Promise<PostRow[]> {
  const res = await fetch(`${API_BASE}/posts`, { credentials: "include" });
  if (!res.ok) throw new Error("Failed to load posts.");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function fetchPost(postId: number): Promise<PostRow> {
  const res = await fetch(`${API_BASE}/posts/${postId}`, { credentials: "include" });
  if (res.status === 404) throw new Error("Post not found.");
  if (!res.ok) throw new Error("Failed to load post.");
  return (await res.json()) as PostRow;
}

export async function createPost(
  title: string,
  content: string,
): Promise<{ success: boolean; postId: number | null }> {
  const res = await fetch(`${API_BASE}/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ title, content }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(
      ((data as any)?.detail 
          ? `${(data as any).error} (Detail: ${(data as any).detail})` 
          : (data as any)?.error) || "Failed to create post."
    );
  }
  return res.json();
}

export async function updatePost(
  postId: number,
  title: string,
  content: string,
): Promise<{ success: boolean }> {
  const res = await fetch(`${API_BASE}/posts/${postId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ title, content }),
  });
  if (!res.ok) throw new Error("Failed to update post.");
  return res.json();
}

export async function deletePost(postId: number): Promise<{ success: boolean }> {
  const res = await fetch(`${API_BASE}/posts/${postId}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to delete post.");
  return res.json();
}

export async function likePost(postId: number): Promise<{ success: boolean }> {
  const res = await fetch(`${API_BASE}/posts/${postId}/like`, {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to like post.");
  return res.json();
}
