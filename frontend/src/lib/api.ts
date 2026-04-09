const API_BASE =
  (import.meta as any).env?.VITE_API_URL || "http://localhost:3000/api";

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
        (data as { error?: string })?.error || "Failed to load dashboard.",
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
        (data as { error?: string })?.error || "Failed to load users.",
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
        (data as { error?: string })?.error || "Failed to update user.",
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
        (data as { error?: string })?.error || "Failed to delete user.",
      );
    }
    if (res.status === 401) throw new Error("Unauthorized. Please log in.");
    if (res.status === 403) throw new Error("Access denied. Admin only.");
    throw new Error(`Request failed with status ${res.status}`);
  }
}

// ─── Categories & Posts ───────────────────────────────────────────────────────

export interface Category {
  id: number;
  name: string;
  description: string | null;
  display_order: number;
}

export interface PostRow {
  id: number;
  title: string;
  content: string;
  views: number;
  is_pinned: boolean;
  is_locked: boolean;
  created_at: string;
  updated_at: string;
  author_id: number;
  author_first_name: string;
  author_last_name: string;
  author_photo: string | null;
}

export interface CategoryPostsResponse {
  category: Category;
  posts: PostRow[];
}

export async function fetchCategories(): Promise<Category[]> {
  const res = await fetch(`${API_BASE}/categories`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to load categories.");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function fetchCategoryPosts(
  categoryId: number,
): Promise<CategoryPostsResponse> {
  const res = await fetch(`${API_BASE}/categories/${categoryId}/posts`, {
    credentials: "include",
  });
  if (res.status === 404) throw new Error("Category not found.");
  if (!res.ok) throw new Error("Failed to load posts.");
  return (await res.json()) as CategoryPostsResponse;
}

export async function createPost(
  categoryId: number,
  title: string,
  content: string,
  priorityLevel: number,
  hoursInvested: number,
): Promise<{ success: boolean; postId: number | null }> {
  const res = await fetch(`${API_BASE}/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ category_id: categoryId, title, content, priority_level: priorityLevel, hours_invested: hoursInvested }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(
      (data as { error?: string })?.error || "Failed to create post.",
    );
  }
  return res.json();
}

// ─── Single Post View ─────────────────────────────────────────────────────────

export interface SinglePost {
  id: number;
  category_id: number;
  title: string;
  content: string;
  priority_level: number;
  hours_invested: number;
  views: number;
  is_pinned: boolean;
  is_locked: boolean;
  created_at: string;
  updated_at: string;
  author_id: number;
  author_first_name: string;
  author_last_name: string;
  author_photo: string | null;
  category_name: string;
}

export async function fetchPost(postId: number): Promise<SinglePost> {
  const res = await fetch(`${API_BASE}/posts/${postId}`, {
    credentials: "include",
  });
  if (res.status === 404) throw new Error("Post not found.");
  if (!res.ok) throw new Error("Failed to load post.");
  return (await res.json()) as SinglePost;
}

// ─── Category Stats (for index page) ─────────────────────────────────────────

export interface CategoryStat {
  id: number;
  name: string;
  description: string | null;
  display_order: number;
  thread_count: number;
  latest_post: {
    id: number;
    title: string;
    created_at: string;
    author_first_name: string;
    author_last_name: string;
    author_photo: string | null;
  } | null;
}

export async function fetchCategoryStats(): Promise<CategoryStat[]> {
  const res = await fetch(`${API_BASE}/categories/stats`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to load category stats.");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

// ─── Logout ───────────────────────────────────────────────────────────────────

export async function logoutUser(): Promise<void> {
  const res = await fetch(`${API_BASE}/logout`, {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(
      (data as { error?: string } | null)?.error || "Logout failed",
    );
  }
  localStorage.removeItem("user");
}

// ─── Comments ─────────────────────────────────────────────────────────────────

export interface CommentRow {
  id: number;
  post_id: number;
  content: string;
  created_at: string;
  updated_at: string;
  author_id: number;
  author_first_name: string;
  author_last_name: string;
  author_photo: string | null;
}

export async function fetchComments(postId: number): Promise<CommentRow[]> {
  const res = await fetch(`${API_BASE}/posts/${postId}/comments`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to load comments.");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function submitComment(
  postId: number,
  content: string,
): Promise<void> {
  const res = await fetch(`${API_BASE}/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ content }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(
      (data as { error?: string })?.error || "Failed to post comment.",
    );
  }
}

// ─── Post Management ──────────────────────────────────────────────────────────

export async function updatePost(
  postId: number,
  title: string,
  content: string,
  priorityLevel: number,
  hoursInvested: number,
): Promise<void> {
  const res = await fetch(`${API_BASE}/posts/${postId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ title, content, priority_level: priorityLevel, hours_invested: hoursInvested }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(
      (data as { error?: string })?.error || "Failed to update post.",
    );
  }
}

export async function deletePost(postId: number): Promise<void> {
  const res = await fetch(`${API_BASE}/posts/${postId}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(
      (data as { error?: string })?.error || "Failed to delete post.",
    );
  }
}

export async function togglePinPost(postId: number, is_pinned: boolean): Promise<void> {
  const res = await fetch(`${API_BASE}/posts/${postId}/pin`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ is_pinned }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(
      (data as { error?: string })?.error || "Failed to pin post.",
    );
  }
}
