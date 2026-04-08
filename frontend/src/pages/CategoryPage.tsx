import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { MessageSquare, Pin, Lock, ChevronRight, PlusCircle, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import ForumHeader from "@/components/ForumHeader";
import ForumFooter from "@/components/ForumFooter";
import { fetchCategoryPosts, type CategoryPostsResponse } from "@/lib/api";

const API_ORIGIN = (
  (import.meta as any).env?.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/api\/?$/, "");

const CategoryPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<CategoryPostsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    fetchCategoryPosts(Number(id))
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load posts."))
      .finally(() => setLoading(false));
  }, [id]);

  const formatDate = (raw: string) => {
    try {
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return raw;
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);
      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins} minute${diffMins !== 1 ? "s" : ""} ago`;
      if (diffHours < 24) return `${diffHours} hour${diffHours !== 1 ? "s" : ""} ago`;
      if (diffDays === 1) return "Yesterday";
      if (diffDays < 7) return `${diffDays} days ago`;
      return d.toLocaleDateString();
    } catch {
      return raw;
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <ForumHeader />

      <div className="container mx-auto px-4 py-4 flex-1">

        {/* Breadcrumb */}
        <nav className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
          <Link to="/" className="hover:text-primary transition-colors">
            Forum
          </Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-foreground font-medium">
            {loading ? "Loading…" : (data?.category.name ?? "Category")}
          </span>
        </nav>

        {/* Category Header */}
        {data && (
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {data.category.name}
              </h1>
              {data.category.description && (
                <p className="text-muted-foreground text-sm mt-1">
                  {data.category.description}
                </p>
              )}
            </div>
            <Button
              className="gap-2"
              onClick={() => navigate(`/create-post?category=${id}`)}
            >
              <PlusCircle className="w-4 h-4" />
              New Post
            </Button>
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="bg-card rounded border border-border p-12 text-center text-muted-foreground">
            Loading posts…
          </div>
        ) : error ? (
          <div className="bg-card rounded border border-border p-12 text-center">
            <p className="text-destructive">{error}</p>
            <Button variant="outline" className="mt-4" onClick={() => navigate("/")}>
              Back to Forum
            </Button>
          </div>
        ) : data && data.posts.length === 0 ? (
          <div className="bg-card rounded border border-border p-16 text-center">
            <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-40" />
            <p className="text-foreground font-medium mb-1">No posts yet</p>
            <p className="text-muted-foreground text-sm mb-6">
              Be the first to start a discussion in this category.
            </p>
            <Button
              className="gap-2"
              onClick={() => navigate(`/create-post?category=${id}`)}
            >
              <PlusCircle className="w-4 h-4" />
              Create First Post
            </Button>
          </div>
        ) : (
          <div className="bg-card rounded border border-border overflow-hidden">
            {/* Table Header */}
            <div className="hidden sm:grid grid-cols-[1fr_140px_100px_80px] gap-4 px-4 py-2 border-b border-border bg-muted/30 text-xs text-muted-foreground font-medium">
              <span>Thread</span>
              <span className="text-center">Author</span>
              <span className="text-center">Date</span>
              <span className="text-center flex items-center justify-center gap-1">
                <Eye className="w-3 h-3" /> Views
              </span>
            </div>

            {/* Posts */}
            {data?.posts.map((post) => (
              <div
                key={post.id}
                className="grid grid-cols-1 sm:grid-cols-[1fr_140px_100px_80px] gap-4 px-4 py-3 border-b border-border last:border-b-0 hover:bg-muted/20 transition-colors"
              >
                {/* Title & indicators */}
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 flex-shrink-0">
                    {post.is_locked ? (
                      <Lock className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <MessageSquare className="w-4 h-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {post.is_pinned && (
                        <Pin className="w-3 h-3 text-primary flex-shrink-0" />
                      )}
                      <Link
                        to={`/post/${post.id}`}
                        className="font-medium text-sm text-primary hover:underline line-clamp-2"
                      >
                        {post.title}
                      </Link>
                      {post.is_locked && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground flex-shrink-0">
                          Locked
                        </span>
                      )}
                    </div>
                    {/* Mobile meta */}
                    <div className="sm:hidden flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                      <span>
                        {post.author_first_name} {post.author_last_name}
                      </span>
                      <span>·</span>
                      <span>{formatDate(post.created_at)}</span>
                      <span>·</span>
                      <span>{post.views} views</span>
                    </div>
                  </div>
                </div>

                {/* Author */}
                <div className="hidden sm:flex items-center justify-center gap-2">
                  <Avatar className="h-6 w-6 flex-shrink-0">
                    <AvatarImage
                      src={
                        post.author_photo
                          ? `${API_ORIGIN}${post.author_photo}`
                          : undefined
                      }
                      alt=""
                    />
                    <AvatarFallback className="text-[10px]">
                      {post.author_first_name?.[0]}
                      {post.author_last_name?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-xs text-muted-foreground truncate max-w-[90px]">
                    {post.author_first_name} {post.author_last_name}
                  </span>
                </div>

                {/* Date */}
                <div className="hidden sm:flex items-center justify-center">
                  <span className="text-xs text-muted-foreground text-center">
                    {formatDate(post.created_at)}
                  </span>
                </div>

                {/* Views */}
                <div className="hidden sm:flex items-center justify-center">
                  <span className="text-xs text-muted-foreground">
                    {post.views.toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ForumFooter />
    </div>
  );
};

export default CategoryPage;
