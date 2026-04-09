const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

/** Stored user shape after login (saved in localStorage). */
export interface StoredUser {
  id: number;
  fname: string;
  lname: string;
  email: string;
  role: string;
  photo: string | null;
}

/** Safe read of stored user; returns null if missing or invalid. */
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

/** Admin API request options: adds x-user-role for backend. */
function adminHeaders(): Record<string, string> {
  const user = getStoredUser();
  const role = user?.role ?? "user";
  return { "x-user-role": role };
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
    headers: adminHeaders(),
    credentials: "include",
  });
  const data = await res.json();
  if (res.status === 403) throw new Error("Access denied.");
  if (!res.ok)
    throw new Error((data as ApiError).error || "Failed to load dashboard.");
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
    headers: adminHeaders(),
    credentials: "include",
  });
  const data = await res.json();
  if (res.status === 403) throw new Error("Access denied.");
  if (!res.ok)
    throw new Error((data as ApiError).error || "Failed to load users.");
  return Array.isArray(data) ? data : [];
}

export async function updateUserCanPost(
  userId: number,
  canPost: boolean,
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/users/${userId}/can-post`, {
    method: "PUT",
    headers: { ...adminHeaders(), "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ can_post: canPost }),
  });
  if (res.status === 403) throw new Error("Access denied.");
  if (!res.ok) {
    const data = await res.json();
    throw new Error((data as ApiError).error || "Failed to update user.");
  }
}

export async function deleteUser(userId: number): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
    method: "DELETE",
    headers: adminHeaders(),
    credentials: "include",
  });
  if (res.status === 403) throw new Error("Access denied.");
  if (!res.ok) {
    const data = await res.json();
    throw new Error((data as ApiError).error || "Failed to delete user.");
  }
}

export interface LoginResponse {
  id: number;
  fname: string;
  lname: string;
  email: string;
  role: string;
  photo: string | null;
}

export interface RegisterResponse {
  success: boolean;
  message: string;
}

export interface ApiError {
  error: string;
}

export async function loginUser(
  email: string,
  password: string,
): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error((data as ApiError).error || "Login failed");
  return data as LoginResponse;
}

export async function registerUser(
  formData: FormData,
): Promise<RegisterResponse> {
  const res = await fetch(`${API_BASE}/register`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok)
    throw new Error((data as ApiError).error || "Registration failed");
  return data as RegisterResponse;
}

// --- Logout ---
export async function logoutUser(): Promise<void> {
  const res = await fetch(`${API_BASE}/logout`, {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error((data as ApiError).error || "Logout failed");
  }
  localStorage.removeItem("user");
}

// --- Categories & Posts ---

export interface Category {
  id: number;
  name: string;
  description: string | null;
  display_order: number;
}

export async function fetchCategories(): Promise<Category[]> {
  const res = await fetch(`${API_BASE}/categories`, {
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error((data as ApiError).error || "Failed to load categories.");
  return Array.isArray(data) ? data : [];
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
  category: { id: number; name: string; description: string | null };
  posts: PostRow[];
}

export async function fetchCategoryPosts(
  categoryId: number,
): Promise<CategoryPostsResponse> {
  const res = await fetch(`${API_BASE}/categories/${categoryId}/posts`, {
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error((data as ApiError).error || "Failed to load posts.");
  return data as CategoryPostsResponse;
}

export interface CreatePostPayload {
  category_id: number;
  title: string;
  content: string;
}

export async function createPost(
  payload: CreatePostPayload,
): Promise<{ success: boolean; postId: number | null }> {
  const res = await fetch(`${API_BASE}/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok)
    throw new Error((data as ApiError).error || "Failed to create post.");
  return data as { success: boolean; postId: number | null };
}

// --- Single post view ---

export interface SinglePost {
  id: number;
  category_id: number;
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
  category_name: string;
}

export async function fetchPost(postId: number): Promise<SinglePost> {
  const res = await fetch(`${API_BASE}/posts/${postId}`, {
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error((data as ApiError).error || "Failed to load post.");
  return data as SinglePost;
}

// --- Category stats for index page ---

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
  const data = await res.json();
  if (!res.ok)
    throw new Error(
      (data as ApiError).error || "Failed to load category stats.",
    );
  return Array.isArray(data) ? data : [];
}
