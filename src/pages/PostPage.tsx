import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ChevronRight, Eye, Pin, Lock, Clock, Calendar } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import ForumHeader from "@/components/ForumHeader";
import ForumFooter from "@/components/ForumFooter";
import { fetchPost, type SinglePost } from "@/lib/api";

const API_ORIGIN = (
  (import.meta as any).env?.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/api\/?$/, "");

const PostPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [post, setPost] = useState<SinglePost | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    fetchPost(Number(id))
      .then(setPost)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load post."),
      )
      .finally(() => setLoading(false));
  }, [id]);

  const formatDate = (raw: string) => {
    try {
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return raw;
      return d.toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return raw;
    }
  };

  const formatRelative = (raw: string) => {
    try {
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return raw;
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);
      if (diffMins < 1) return "Just now";
      if (diffMins < 60)
        return `${diffMins} minute${diffMins !== 1 ? "s" : ""} ago`;
      if (diffHours < 24)
        return `${diffHours} hour${diffHours !== 1 ? "s" : ""} ago`;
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
          {post ? (
            <>
              <Link
                to={`/category/${post.category_id}`}
                className="hover:text-primary transition-colors"
              >
                {post.category_name}
              </Link>
              <ChevronRight className="w-3 h-3" />
              <span className="text-foreground font-medium line-clamp-1">
                {post.title}
              </span>
            </>
          ) : (
            <span className="text-foreground font-medium">
              {loading ? "Loading…" : "Post"}
            </span>
          )}
        </nav>

        {/* Content */}
        {loading ? (
          <div className="bg-card rounded border border-border p-12 text-center text-muted-foreground">
            Loading post…
          </div>
        ) : error ? (
          <div className="bg-card rounded border border-border p-12 text-center">
            <p className="text-destructive">{error}</p>
            <button
              onClick={() => navigate("/")}
              className="mt-4 text-sm text-primary hover:underline"
            >
              Back to Forum
            </button>
          </div>
        ) : post ? (
          <div className="space-y-4">
            {/* Post Header */}
            <div className="bg-card rounded-t border border-border">
              <div className="px-6 py-4 border-b border-border">
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  {post.is_pinned && (
                    <Badge
                      variant="secondary"
                      className="gap-1 text-xs"
                    >
                      <Pin className="w-3 h-3" />
                      Pinned
                    </Badge>
                  )}
                  {post.is_locked && (
                    <Badge
                      variant="outline"
                      className="gap-1 text-xs"
                    >
                      <Lock className="w-3 h-3" />
                      Locked
                    </Badge>
                  )}
                </div>
                <h1 className="text-xl font-bold text-foreground">
                  {post.title}
                </h1>
                <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {formatRelative(post.created_at)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Eye className="w-3 h-3" />
                    {post.views.toLocaleString()} views
                  </span>
                  {post.updated_at !== post.created_at && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Edited {formatRelative(post.updated_at)}
                    </span>
                  )}
                </div>
              </div>

              {/* Post Body */}
              <div className="flex flex-col sm:flex-row">
                {/* Author sidebar */}
                <div className="sm:w-48 flex-shrink-0 px-6 py-4 sm:border-r border-b sm:border-b-0 border-border bg-muted/20">
                  <div className="flex sm:flex-col items-center sm:items-center gap-3">
                    <Avatar className="h-16 w-16">
                      <AvatarImage
                        src={
                          post.author_photo
                            ? `${API_ORIGIN}${post.author_photo}`
                            : undefined
                        }
                        alt=""
                      />
                      <AvatarFallback className="text-lg">
                        {post.author_first_name?.[0]}
                        {post.author_last_name?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="sm:text-center">
                      <p className="font-semibold text-sm text-primary">
                        {post.author_first_name} {post.author_last_name}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Post content */}
                <div className="flex-1 px-6 py-4 min-w-0">
                  <div className="prose prose-sm prose-invert max-w-none text-foreground whitespace-pre-wrap break-words">
                    {post.content}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <ForumFooter />
    </div>
  );
};

export default PostPage;
